import base64
import json
import time

import httpx
import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import get_auth_service
from app.core.config import Settings
from app.main import create_app
from app.services.supabase_auth import SupabaseAuth

USER_ID = "c962a416-a226-4ee8-8b7f-f6659b889770"


@pytest.fixture
def oauth_client():
    upstream = {"status": 200}
    calls = []

    def handler(request):
        calls.append(request)
        body = {"id": USER_ID} if request.url.path.endswith("/user") else upstream.get("body", {})
        return httpx.Response(upstream["status"], json=body)

    async def auth_override():
        async with httpx.AsyncClient(
            base_url="https://test.supabase.co/auth/v1/",
            transport=httpx.MockTransport(handler),
        ) as client:
            yield SupabaseAuth(client)

    app = create_app(
        Settings(_env_file=None, environment="test", supabase_url="https://test.supabase.co")
    )
    app.dependency_overrides[get_auth_service] = auth_override
    with TestClient(app) as client:
        yield client, upstream, calls


def token(**changes):
    claims = {
        "iss": "https://test.supabase.co/auth/v1",
        "aud": "authenticated",
        "role": "authenticated",
        "sub": USER_ID,
        "client_id": "approved-client",
        "exp": int(time.time()) + 3600,
        **changes,
    }
    payload = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip("=")
    # Signatures are checked by Supabase; only the provider HTTP response is mocked here.
    return f"header.{payload}.signature"


def test_resource_discovery(oauth_client):
    client, _, calls = oauth_client
    response = client.get("/api/v1/oauth/resource")
    assert response.status_code == 200
    assert response.json()["resource"] == "http://localhost:3000/api/mcp"
    assert response.json()["authorization_servers"] == ["https://test.supabase.co/auth/v1"]
    assert response.headers["cache-control"] == "no-store"
    assert not calls


def test_identity_validates_with_supabase_before_using_claims(oauth_client):
    client, _, calls = oauth_client
    access_token = token()
    response = client.get(
        "/api/v1/oauth/identity", headers={"Authorization": f"Bearer {access_token}"}
    )
    assert response.status_code == 200
    assert response.json()["user_id"] == USER_ID
    assert response.json()["client_id"] == "approved-client"
    assert calls[0].url.path == "/auth/v1/user"
    assert calls[0].headers["authorization"] == f"Bearer {access_token}"
    assert "token" not in response.text


@pytest.mark.parametrize(
    "changes",
    [
        {"client_id": None},
        {"client_id": ""},
        {"exp": 1},
        {"exp": "later"},
        {"iss": "https://attacker.example/auth/v1"},
        {"aud": "other-resource"},
        {"role": "service_role"},
        {"sub": "another-user"},
    ],
)
def test_identity_rejects_wrong_claims(oauth_client, changes):
    client, _, _ = oauth_client
    response = client.get(
        "/api/v1/oauth/identity", headers={"Authorization": f"Bearer {token(**changes)}"}
    )
    assert response.status_code == 401


@pytest.mark.parametrize("provider_status,expected", [(401, 401), (500, 503)])
def test_provider_rejection_cannot_be_bypassed(oauth_client, provider_status, expected):
    client, upstream, _ = oauth_client
    upstream["status"] = provider_status
    assert (
        client.get(
            "/api/v1/oauth/identity", headers={"Authorization": f"Bearer {token()}"}
        ).status_code
        == expected
    )


def test_missing_or_malformed_token(oauth_client):
    client, _, calls = oauth_client
    assert client.get("/api/v1/oauth/identity").status_code == 401
    assert not calls
    assert (
        client.get(
            "/api/v1/oauth/identity", headers={"Authorization": "Bearer malformed"}
        ).status_code
        == 401
    )


AUTHORIZATION_ID = "m2kldu7urucgse5ct4it4mbrfjbmyug5"


def test_consent_details_use_existing_session_and_filter_provider_response(oauth_client):
    client, upstream, calls = oauth_client
    upstream["body"] = {
        "authorization_id": AUTHORIZATION_ID,
        "client": {"id": "client-id", "name": "Inspector", "secret": "never-expose"},
        "scope": "openid email",
        "redirect_uri": "http://localhost:6274/oauth/callback",
        "internal": "never-expose",
    }
    response = client.get(
        f"/api/v1/oauth/authorizations/{AUTHORIZATION_ID}",
        headers={"Authorization": "Bearer website-session"},
    )
    assert response.status_code == 200
    assert response.json()["client"]["name"] == "Inspector"
    assert "never-expose" not in response.text
    assert calls[-1].url.path == f"/auth/v1/oauth/authorizations/{AUTHORIZATION_ID}"
    assert calls[-1].headers["authorization"] == "Bearer website-session"


@pytest.mark.parametrize("decision", ["approve", "deny"])
def test_decision_calls_supabase_consent_and_preserves_callback(oauth_client, decision):
    client, upstream, calls = oauth_client
    callback = "http://localhost:6274/oauth/callback?state=original&" + (
        "code=supabase-code" if decision == "approve" else "error=access_denied"
    )
    upstream["body"] = {"redirect_url": callback}
    response = client.post(
        f"/api/v1/oauth/authorizations/{AUTHORIZATION_ID}/consent",
        json={"decision": decision},
        headers={"Authorization": "Bearer website-session"},
    )
    assert response.status_code == 200
    assert response.json() == {"redirect_url": callback}
    assert calls[-1].url.path.endswith(f"/{AUTHORIZATION_ID}/consent")
    assert json.loads(calls[-1].content) == {"action": decision}


def test_consent_requires_session_and_explicit_decision(oauth_client):
    client, _, calls = oauth_client
    path = f"/api/v1/oauth/authorizations/{AUTHORIZATION_ID}"
    assert client.get(path).status_code == 401
    assert client.post(f"{path}/consent", json={"decision": "approve"}).status_code == 401
    assert not calls
    assert (
        client.post(
            f"{path}/consent",
            json={"decision": "anything"},
            headers={"Authorization": "Bearer website-session"},
        ).status_code
        == 422
    )


def test_invalid_or_expired_consent_does_not_expose_provider_errors(oauth_client):
    client, upstream, _ = oauth_client

    # Validate session first, then reject the authorization itself.
    async def auth_override():
        def handler(request):
            return (
                httpx.Response(200, json={"id": USER_ID})
                if request.url.path.endswith("/user")
                else httpx.Response(400, json={"error": "private-upstream-detail"})
            )

        async with httpx.AsyncClient(
            base_url="https://test.supabase.co/auth/v1/", transport=httpx.MockTransport(handler)
        ) as adapter:
            yield SupabaseAuth(adapter)

    client.app.dependency_overrides[get_auth_service] = auth_override
    response = client.get(
        f"/api/v1/oauth/authorizations/{AUTHORIZATION_ID}",
        headers={"Authorization": "Bearer website-session"},
    )
    assert response.status_code == 400
    assert "private-upstream-detail" not in response.text
