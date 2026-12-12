"""Opt-in verification against real Supabase RLS; cleans up only its random resources."""

import os
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

pytestmark = pytest.mark.skipif(
    os.environ.get("BRIEFREADY_RUN_WORKSPACE_LIVE_TESTS") != "1",
    reason="Requires explicit development Supabase and applied workspace/invitation migrations",
)


def test_live_mcp_private_briefs_membership_guest_and_revocation():
    settings = Settings()
    assert settings.environment == "development" and settings.auth_test_mode
    key = settings.supabase_admin_key.get_secret_value()
    admin_headers = {"apikey": key}
    if key.startswith("eyJ"):
        admin_headers["Authorization"] = f"Bearer {key}"
    users, workspaces = [], []
    with httpx.Client(
        base_url=str(settings.supabase_url), headers=admin_headers, timeout=20
    ) as admin:
        with TestClient(create_app(settings), client=("127.0.0.1", 50008)) as client:
            try:
                sessions = []
                for _ in range(3):
                    response = client.post(
                        "/api/v1/auth/verify-email",
                        json={
                            "email": f"mcp-access-check-{uuid4().hex}@example.com",
                            "token": "123456",
                        },
                    )
                    assert response.status_code == 200, "Development sign-in failed"
                    session = response.json()
                    users.append(session["user"]["id"])
                    sessions.append({"Authorization": f"Bearer {session['access_token']}"})
                owner, member, stranger = sessions
                workspace = client.post("/api/v1/workspaces/current", headers=owner)
                assert workspace.status_code == 200
                workspace_id = workspace.json()["id"]
                workspaces.append(workspace_id)
                documents = []
                for title in ("MCP access check first", "MCP access check private sibling"):
                    document = {
                        "id": str(uuid4()),
                        "title": title,
                        "request": "Permission test content",
                        "category": "Website",
                        "createdAt": "2026-12-12T00:00:00Z",
                        "questions": [],
                        "answers": {},
                    }
                    created = client.post(
                        f"/api/v1/workspaces/{workspace_id}/briefs", headers=owner, json=document
                    )
                    assert created.status_code == 201
                    documents.append(created.json())
                first, sibling = documents
                path = f"/api/v1/mcp/briefs/{first['id']}"
                assert client.get(path, headers=owner).status_code == 200
                assert client.get(path, headers=member).status_code == 404
                assert client.get(path, headers=stranger).status_code == 404
                hidden_list = client.get("/api/v1/mcp/briefs", headers=stranger)
                assert hidden_list.status_code == 200, hidden_list.json()
                assert hidden_list.json()["briefs"] == []
                assert (
                    client.get(
                        f"/api/v1/mcp/briefs?workspace_id={workspace_id}", headers=member
                    ).json()["briefs"]
                    == []
                )

                # Provision a viewer only in this test's workspace, using the fixture admin.
                inserted = admin.post(
                    "/rest/v1/workspace_members",
                    json={
                        "workspace_id": workspace_id,
                        "user_id": users[1],
                        "role": "viewer",
                    },
                )
                assert inserted.is_success
                assert client.get(path, headers=member).status_code == 200
                page = client.get("/api/v1/mcp/briefs?limit=1", headers=member)
                assert page.status_code == 200 and page.json()["next_offset"] == 1
                second = client.get("/api/v1/mcp/briefs?limit=1&offset=1", headers=member)
                assert second.status_code == 200 and second.json()["next_offset"] is None
                assert {
                    page.json()["briefs"][0]["brief_id"],
                    second.json()["briefs"][0]["brief_id"],
                } == {first["id"], sibling["id"]}

                guest = admin.post(
                    "/rest/v1/brief_members",
                    json={
                        "brief_id": first["id"],
                        "user_id": users[2],
                        "role": "viewer",
                    },
                )
                assert guest.is_success
                assert client.get(path, headers=stranger).status_code == 200
                assert (
                    client.get(f"/api/v1/mcp/briefs/{sibling['id']}", headers=stranger).status_code
                    == 404
                )
                assert [
                    row["brief_id"]
                    for row in client.get("/api/v1/mcp/briefs", headers=stranger).json()["briefs"]
                ] == [first["id"]]
                revoked = admin.delete(
                    "/rest/v1/brief_members",
                    params={"brief_id": f"eq.{first['id']}", "user_id": f"eq.{users[2]}"},
                )
                assert revoked.is_success
                assert client.get(path, headers=stranger).status_code == 404
                revoked = admin.delete(
                    "/rest/v1/workspace_members",
                    params={"workspace_id": f"eq.{workspace_id}", "user_id": f"eq.{users[1]}"},
                )
                assert revoked.is_success
                assert client.get(path, headers=member).status_code == 404
                assert client.get("/api/v1/mcp/briefs", headers=member).json()["briefs"] == []
            finally:
                cleanup_ok = True
                for identifier in workspaces:
                    cleanup_ok = (
                        admin.delete(
                            "/rest/v1/workspaces", params={"id": f"eq.{identifier}"}
                        ).is_success
                        and cleanup_ok
                    )
                for identifier in users:
                    cleanup_ok = (
                        admin.delete(f"/auth/v1/admin/users/{identifier}").is_success and cleanup_ok
                    )
                assert cleanup_ok, "A random live test resource needs cleanup"
