"""MCP data contracts with a user-scoped simulated Supabase transport."""

import json
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import AccessToken, get_auth_service, get_workspace_service
from app.core.config import Settings
from app.main import create_app
from app.repositories.workspaces import WorkspaceRepository
from app.services.supabase_auth import SupabaseAuth
from app.services.workspaces import WorkspaceService

OWNER, MEMBER, OTHER = [str(uuid4()) for _ in range(3)]
WORKSPACE, PRIVATE = [str(uuid4()) for _ in range(2)]
FIRST, SECOND, HIDDEN = [str(uuid4()) for _ in range(3)]


@pytest.fixture
def mcp_client():
    calls = []
    members = {WORKSPACE: {OWNER, MEMBER}, PRIVATE: {OWNER}}
    guests = set()
    users = {"owner": OWNER, "member": MEMBER, "other": OTHER}
    documents = {}
    for identifier, workspace in [(FIRST, WORKSPACE), (SECOND, WORKSPACE), (HIDDEN, PRIVATE)]:
        documents[identifier] = {
            "id": identifier,
            "workspace_id": workspace,
            "version": 2,
            "created_at": "2026-12-12T00:00:00Z",
            "updated_at": "2026-12-12T00:00:00Z",
            "document": {
                "id": identifier,
                "title": f"Brief {identifier}",
                "category": "Website",
                "request": "Private project details",
                "createdAt": "2026-12-12T00:00:00Z",
                "questions": [
                    {
                        "id": "q1",
                        "section": "Scope",
                        "label": "Audience?",
                        "attachments": [
                            {
                                "id": "f1",
                                "kind": "document",
                                "name": "notes.txt",
                                "mimeType": "text/plain",
                                "storagePath": "private/object",
                                "dataUrl": "https://private-signed-url.example",
                            }
                        ],
                    }
                ],
                "answers": {"q1": "Customers"},
            },
        }

    def allowed(actor, identifier):
        row = documents.get(identifier)
        return bool(
            row and (actor in members[row["workspace_id"]] or (actor, identifier) in guests)
        )

    def handler(request):
        calls.append(request)
        assert request.headers["apikey"] == "public-test-key"
        actor = users.get(request.headers.get("authorization", "").removeprefix("Bearer "))
        if not actor:
            return httpx.Response(401, json={})
        if request.url.path.endswith("/user"):
            return httpx.Response(200, json={"id": actor})
        if request.url.path.endswith("/rpc/brief_access"):
            body = json.loads(request.content)
            assert body["p_write"] is False
            return httpx.Response(200, json=allowed(actor, body["p_brief"]))
        assert request.url.path.endswith("/briefs")
        params = request.url.params
        rows = [row for identifier, row in documents.items() if allowed(actor, identifier)]
        for key in ("id", "workspace_id"):
            if params.get(key):
                rows = [row for row in rows if row[key] == params[key].removeprefix("eq.")]
        offset = int(params.get("offset", "0"))
        rows = rows[offset : offset + int(params.get("limit", "100"))]
        if "title:document->>title" in params.get("select", ""):
            rows = [
                {**row, "title": row["document"]["title"], "category": row["document"]["category"]}
                for row in rows
            ]
        return httpx.Response(200, json=rows)

    def adapter(token):
        return httpx.AsyncClient(
            base_url="https://test.supabase.co/rest/v1/",
            headers={"apikey": "public-test-key", "Authorization": f"Bearer {token}"},
            transport=httpx.MockTransport(handler),
        )

    async def auth_override(token: AccessToken):
        async with adapter(token) as client:
            yield SupabaseAuth(client)

    async def workspace_override(token: AccessToken):
        async with adapter(token) as client:
            yield WorkspaceService(WorkspaceRepository(client), None)

    app = create_app(Settings(_env_file=None, environment="test"))
    app.dependency_overrides[get_auth_service] = auth_override
    app.dependency_overrides[get_workspace_service] = workspace_override
    with TestClient(app) as client:
        yield client, members, guests, calls


def headers(actor):
    return {"Authorization": f"Bearer {actor}"}


def test_list_is_user_scoped_paginated_and_has_no_body_or_attachment_urls(mcp_client):
    client, _, _, calls = mcp_client
    first = client.get("/api/v1/mcp/briefs?limit=1", headers=headers("member"))
    assert first.status_code == 200
    assert first.json()["next_offset"] == 1
    assert first.json()["briefs"][0]["brief_id"] == FIRST
    assert "Private project details" not in first.text and "private-signed-url" not in first.text
    assert first.headers["cache-control"] == "no-store"
    second = client.get("/api/v1/mcp/briefs?limit=1&offset=1", headers=headers("member"))
    assert second.json()["briefs"][0]["brief_id"] == SECOND
    assert second.json()["next_offset"] is None
    assert all(call.headers["authorization"] == "Bearer member" for call in calls)


def test_unrelated_user_cannot_list_or_read_private_briefs(mcp_client):
    client, _, _, _ = mcp_client
    assert client.get("/api/v1/mcp/briefs", headers=headers("other")).json()["briefs"] == []
    assert (
        client.get(f"/api/v1/mcp/briefs?workspace_id={PRIVATE}", headers=headers("member")).json()[
            "briefs"
        ]
        == []
    )
    denied = client.get(f"/api/v1/mcp/briefs/{HIDDEN}", headers=headers("member"))
    missing = client.get(f"/api/v1/mcp/briefs/{uuid4()}", headers=headers("member"))
    assert denied.status_code == missing.status_code == 404
    assert denied.json() == missing.json()
    assert "Private project details" not in denied.text


@pytest.mark.parametrize("actor", ["owner", "member"])
def test_owner_and_workspace_member_can_read_content_without_file_capabilities(mcp_client, actor):
    client, _, _, _ = mcp_client
    response = client.get(f"/api/v1/mcp/briefs/{FIRST}", headers=headers(actor))
    assert response.status_code == 200
    data = response.json()
    assert data["document"]["request"] == "Private project details"
    assert data["document"]["answers"] == {"q1": "Customers"}
    assert data["document"]["version"] == data["version"] == 2
    assert "private-signed-url" not in response.text and "private/object" not in response.text
    assert data["document"]["questions"][0]["attachments"][0]["name"] == "notes.txt"


def test_explicit_brief_guest_and_revocation(mcp_client):
    client, members, guests, _ = mcp_client
    guests.add((OTHER, FIRST))
    assert [
        row["brief_id"]
        for row in client.get("/api/v1/mcp/briefs", headers=headers("other")).json()["briefs"]
    ] == [FIRST]
    assert client.get(f"/api/v1/mcp/briefs/{FIRST}", headers=headers("other")).status_code == 200
    assert client.get(f"/api/v1/mcp/briefs/{SECOND}", headers=headers("other")).status_code == 404
    guests.clear()
    assert client.get(f"/api/v1/mcp/briefs/{FIRST}", headers=headers("other")).status_code == 404
    members[WORKSPACE].remove(MEMBER)
    assert client.get(f"/api/v1/mcp/briefs/{FIRST}", headers=headers("member")).status_code == 404


@pytest.mark.parametrize("query", ["limit=0", "limit=101", "offset=-1", "workspace_id=invalid"])
def test_invalid_queries_rejected(mcp_client, query):
    client, _, _, _ = mcp_client
    assert client.get(f"/api/v1/mcp/briefs?{query}", headers=headers("owner")).status_code == 422


def test_missing_authentication_and_invalid_ids(mcp_client):
    client, _, _, _ = mcp_client
    assert client.get("/api/v1/mcp/briefs").status_code == 401
    assert client.get(f"/api/v1/mcp/briefs/{FIRST}").status_code == 401
    assert client.get("/api/v1/mcp/briefs/not-a-uuid", headers=headers("owner")).status_code == 422
