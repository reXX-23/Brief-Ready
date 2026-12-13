import json
from datetime import datetime, timezone
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import get_current_user, get_invitation_service
from app.core.config import Settings
from app.main import create_app
from app.repositories.workspaces import WorkspaceRepository
from app.schemas.auth import AuthUser
from app.services.invitations import InvitationService, secret_hash


@pytest.fixture
def invitations():
    state = {
        "allowed": True,
        "briefs": [],
        "accept": {"scope": "workspace", "workspaceId": str(uuid4()), "briefId": None},
        "calls": [],
    }
    settings = Settings(_env_file=None, environment="test")

    def handler(request):
        body = json.loads(request.content) if request.content else {}
        state["calls"].append((request.url.path, body))
        if request.url.path.endswith("workspace_can_invite"):
            return httpx.Response(200, json=state["allowed"])
        if request.url.path.endswith("/briefs"):
            return httpx.Response(200, json=state["briefs"])
        if request.url.path.endswith("create_invitation"):
            return httpx.Response(
                200, json={"id": str(uuid4()), "scope": body["p_scope"], "role": body["p_role"]}
            )
        if request.url.path.endswith("accept_invitation"):
            return httpx.Response(200, json=state["accept"])
        if request.url.path.endswith("revoke_invitation"):
            return httpx.Response(204)
        return httpx.Response(200, json=[])

    async def service():
        async with httpx.AsyncClient(
            base_url="https://project.test/rest/v1/", transport=httpx.MockTransport(handler)
        ) as client:
            yield InvitationService(WorkspaceRepository(client), "https://app.test")

    app = create_app(settings)
    app.dependency_overrides[get_current_user] = lambda: AuthUser(
        id=uuid4(), email="owner@example.com", email_confirmed_at=datetime.now(timezone.utc)
    )
    app.dependency_overrides[get_invitation_service] = service
    with TestClient(app) as client:
        yield client, state


def payload(**values):
    return {
        "workspaceId": str(uuid4()),
        "scope": "workspace",
        "method": "link",
        "role": "viewer",
        **values,
    }


def test_link_only_sends_hash_to_database_and_is_not_cached(invitations):
    client, state = invitations
    response = client.post("/api/v1/invitations", json=payload())
    assert response.status_code == 201
    token = response.json()["link"].split("#token=")[1]
    body = state["calls"][-1][1]
    assert body["p_token_hash"] == secret_hash(token) and len(token) >= 40
    assert token not in json.dumps(body)
    assert "no-store" in response.headers["cache-control"]
    assert body["p_email"] is None
    assert "emailSent" not in response.json()


def test_codes_are_random_and_normalized_before_hashing(invitations):
    client, state = invitations
    first = client.post("/api/v1/invitations", json=payload(method="code")).json()["code"]
    second = client.post("/api/v1/invitations", json=payload(method="code")).json()["code"]
    assert first != second and len(first.replace("-", "")) == 16
    response = client.post(
        "/api/v1/invitations/accept", json={"secret": first.lower(), "method": "code"}
    )
    assert response.status_code == 200
    assert state["calls"][-1][1] == {"p_hash": secret_hash(first.replace("-", "")), "p_code": True}


@pytest.mark.parametrize(
    "values",
    [
        {"scope": "brief"},
        {"scope": "brief", "briefId": str(uuid4()), "role": "admin"},
        {"briefId": str(uuid4())},
        {"role": "owner"},
        {"method": "email"},
        {"email": "client@gmail.com"},
        {"expiresInHours": 169},
    ],
)
def test_invalid_invitation_permissions_or_scope_rejected(invitations, values):
    client, state = invitations
    assert client.post("/api/v1/invitations", json=payload(**values)).status_code == 422
    assert not state["calls"]


def test_unprivileged_users_cannot_generate_invites(invitations):
    client, state = invitations
    state["allowed"] = False
    assert client.post("/api/v1/invitations", json=payload()).status_code == 403
    assert len(state["calls"]) == 1


@pytest.mark.parametrize("method", ["link", "code"])
@pytest.mark.parametrize("status", ["generating", "ready", "error"])
def test_planning_brief_requires_saved_approval_before_inviting(invitations, method, status):
    client, state = invitations
    state["briefs"] = [{"document": {"planning": {"status": status}}}]
    response = client.post(
        "/api/v1/invitations",
        json=payload(scope="brief", briefId=str(uuid4()), method=method),
    )
    assert response.status_code == 403
    assert "Approve this brief" in response.text
    assert not any(path.endswith("create_invitation") for path, _ in state["calls"])


@pytest.mark.parametrize("method", ["link", "code"])
@pytest.mark.parametrize(
    "document",
    [
        {},
        {"planning": None},
        {"planning": {"status": "ready", "approvedAt": "2026-12-13T12:00:00Z"}},
    ],
)
def test_approved_and_manual_briefs_allow_invitations(invitations, method, document):
    client, state = invitations
    state["briefs"] = [{"document": document}]
    response = client.post(
        "/api/v1/invitations",
        json=payload(scope="brief", briefId=str(uuid4()), method=method),
    )
    assert response.status_code == 201


def test_invitation_cannot_target_missing_or_inaccessible_brief(invitations):
    client, state = invitations
    response = client.post(
        "/api/v1/invitations", json=payload(scope="brief", briefId=str(uuid4()))
    )
    assert response.status_code == 404
    assert not any(path.endswith("create_invitation") for path, _ in state["calls"])


@pytest.mark.parametrize("error,status", [("invalid", 400), ("rate_limit", 429)])
def test_failed_acceptance_has_safe_error(invitations, error, status):
    client, state = invitations
    state["accept"] = {"error": error}
    response = client.post(
        "/api/v1/invitations/accept", json={"secret": "SOME-INVITE-CODE", "method": "code"}
    )
    assert response.status_code == status
    assert "SOME-INVITE-CODE" not in response.text
