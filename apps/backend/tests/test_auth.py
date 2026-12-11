import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import get_auth_service
from app.core.config import Settings
from app.main import create_app
from app.services.supabase_auth import SupabaseAuth

USER = {
    "id": "c962a416-a226-4ee8-8b7f-f6659b889770",
    "email": "member@gmail.com",
    "email_confirmed_at": None,
    "created_at": None,
}
SESSION = {
    "access_token": "access-token",
    "refresh_token": "new-refresh-token",
    "token_type": "bearer",
    "expires_in": 3600,
    "user": USER,
}


@pytest.fixture
def auth_client():
    calls = []
    upstream = {"status": 200, "body": SESSION, "fail": False}

    def handler(request):
        calls.append(request)
        if upstream["fail"]:
            raise httpx.ConnectError("private-provider-detail", request=request)
        return httpx.Response(upstream["status"], json=upstream["body"])

    async def service_override():
        async with httpx.AsyncClient(
            base_url="https://test.supabase.co/auth/v1/",
            headers={"apikey": "public-test-key"},
            transport=httpx.MockTransport(handler),
        ) as client:
            yield SupabaseAuth(client)

    app = create_app(Settings(_env_file=None, environment="test"))
    app.dependency_overrides[get_auth_service] = service_override
    with TestClient(app) as client:
        yield client, upstream, calls


def test_request_code_creates_new_users_without_password(auth_client):
    client, upstream, calls = auth_client
    upstream["body"] = {}
    response = client.post("/api/v1/auth/request-code", json={"email": "member@gmail.com"})

    assert response.status_code == 202
    assert calls[0].url.path == "/auth/v1/otp"
    assert json.loads(calls[0].content) == {"email": "member@gmail.com", "create_user": True}
    assert "access_token" not in response.json()
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize(
    "body", [{"email": "invalid"}, {"email": "member@gmail.com", "password": "123456"}]
)
def test_invalid_code_request_does_not_echo_inputs(auth_client, body):
    client, _, calls = auth_client
    response = client.post("/api/v1/auth/request-code", json=body)

    assert response.status_code == 422
    assert all("input" not in error for error in response.json()["detail"])
    assert calls == []


def test_email_otp_verification_returns_session(auth_client):
    client, _, calls = auth_client
    response = client.post(
        "/api/v1/auth/verify-email", json={"email": "member@gmail.com", "token": "654321"}
    )

    assert response.status_code == 200
    assert response.json() == SESSION
    assert calls[0].url.path == "/auth/v1/verify"
    assert json.loads(calls[0].content) == {
        "email": "member@gmail.com",
        "token": "654321",
        "type": "email",
    }
    assert calls[0].headers["apikey"] == "public-test-key"
    assert "authorization" not in calls[0].headers


@pytest.mark.parametrize(("provider_status", "expected"), [(400, 400), (429, 429), (500, 503)])
def test_verification_errors_are_sanitized(auth_client, provider_status, expected):
    client, upstream, _ = auth_client
    upstream.update(status=provider_status, body={"msg": "private-provider-detail"})
    response = client.post(
        "/api/v1/auth/verify-email", json={"email": "member@gmail.com", "token": "123456"}
    )

    assert response.status_code == expected
    assert "private-provider-detail" not in response.text
    assert "123456" not in response.text


def test_me_requires_token(auth_client):
    client, _, calls = auth_client
    assert client.get("/api/v1/auth/me").status_code == 401
    assert calls == []


def test_email_delivery_limit_returns_safe_retry_guidance(auth_client):
    client, upstream, _ = auth_client
    upstream.update(
        status=429, body={"error_code": "over_email_send_rate_limit", "msg": "private-detail"}
    )
    response = client.post("/api/v1/auth/request-code", json={"email": "member@gmail.com"})

    assert response.status_code == 429
    assert response.json()["detail"]["code"] == "email_rate_limit"
    assert response.headers["retry-after"] == "60"
    assert "private-detail" not in response.text


def test_me_validates_token_with_provider(auth_client):
    client, upstream, calls = auth_client
    upstream["body"] = {**USER, "user_metadata": {"private": "not-public"}}
    response = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer user-token"})

    assert response.status_code == 200
    assert response.json() == USER
    assert calls[0].headers["authorization"] == "Bearer user-token"


def test_me_rejects_provider_rejected_token(auth_client):
    client, upstream, _ = auth_client
    upstream.update(status=401, body={"error_code": "bad_jwt"})
    response = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer forged-token"})

    assert response.status_code == 401
    assert "forged-token" not in response.text


def test_refresh_rotates_tokens(auth_client):
    client, _, calls = auth_client
    response = client.post("/api/v1/auth/refresh", json={"refresh_token": "old-refresh-token"})

    assert response.status_code == 200
    assert response.json()["refresh_token"] == "new-refresh-token"
    assert calls[0].url.params["grant_type"] == "refresh_token"
    assert json.loads(calls[0].content) == {"refresh_token": "old-refresh-token"}


def test_logout_revokes_current_session(auth_client):
    client, upstream, calls = auth_client
    upstream.update(status=204, body=None)
    response = client.post("/api/v1/auth/logout", headers={"Authorization": "Bearer user-token"})

    assert response.status_code == 204
    assert response.content == b""
    assert calls[0].url.params["scope"] == "local"


def test_network_failure_is_safe(auth_client):
    client, upstream, _ = auth_client
    upstream["fail"] = True
    response = client.post("/api/v1/auth/request-code", json={"email": "member@gmail.com"})

    assert response.status_code == 503
    assert "private-provider-detail" not in response.text


def test_unconfigured_auth_does_not_break_health(monkeypatch):
    for name in (
        "BRIEFREADY_SUPABASE_URL",
        "SUPABASE_URL",
        "BRIEFREADY_SUPABASE_KEY",
        "SUPABASE_PUBLISHABLE_KEY",
        "SUPABASE_ANON_KEY",
    ):
        monkeypatch.delenv(name, raising=False)
    app = create_app(Settings(_env_file=None, environment="test"))
    with TestClient(app) as client:
        assert (
            client.post("/api/v1/auth/request-code", json={"email": "member@gmail.com"}).status_code
            == 503
        )
        assert client.get("/api/v1/health").status_code == 200


def test_environment_aliases_hide_public_key(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://test.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
    settings = Settings(_env_file=None)

    assert str(settings.supabase_url) == "https://test.supabase.co/"
    assert settings.supabase_key.get_secret_value() == "sb_publishable_test"
    assert "sb_publishable_test" not in repr(settings)
