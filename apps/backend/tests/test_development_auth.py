import json
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api.dependencies import get_auth_service, get_development_auth
from app.core.config import Settings
from app.main import create_app
from app.services.development_auth import DevelopmentAuth
from app.services.supabase_auth import SupabaseAuth


@pytest.fixture
def development_client():
    calls, users, links = [], {}, {}

    def handler(request):
        calls.append(request)
        body = json.loads(request.content) if request.content else {}
        if request.url.path.endswith("/admin/generate_link"):
            assert request.headers["apikey"] == "sb_secret_test_admin"
            email = body["email"]
            users.setdefault(email, {"id": str(uuid4()), "email": email})
            hashed_token = str(uuid4())
            links[hashed_token] = email
            return httpx.Response(
                200, json={"hashed_token": hashed_token, "verification_type": "magiclink"}
            )
        if request.url.path.endswith("/verify"):
            assert request.headers["apikey"] == "sb_publishable_test"
            assert "authorization" not in request.headers
            email = links.pop(body["token_hash"])
            return httpx.Response(
                200,
                json={
                    "access_token": "issued-access-token",
                    "refresh_token": "issued-refresh-token",
                    "token_type": "bearer",
                    "expires_in": 3600,
                    "user": users[email],
                },
            )
        if request.url.path.endswith("/otp"):
            return httpx.Response(200, json={})
        raise AssertionError(f"Unexpected auth request path: {request.url.path}")

    async def public_override():
        async with httpx.AsyncClient(
            base_url="https://test.supabase.co/auth/v1/",
            headers={"apikey": "sb_publishable_test"},
            transport=httpx.MockTransport(handler),
        ) as client:
            yield SupabaseAuth(client)

    async def development_override():
        async with httpx.AsyncClient(
            base_url="https://test.supabase.co/auth/v1/",
            headers={"apikey": "sb_publishable_test"},
            transport=httpx.MockTransport(handler),
        ) as public:
            async with httpx.AsyncClient(
                base_url="https://test.supabase.co/auth/v1/",
                headers={"apikey": "sb_secret_test_admin"},
                transport=httpx.MockTransport(handler),
            ) as admin:
                yield DevelopmentAuth(SupabaseAuth(public), SupabaseAuth(admin), local=True)

    app = create_app(Settings(_env_file=None, environment="test", auth_test_mode=True))
    app.dependency_overrides[get_auth_service] = public_override
    app.dependency_overrides[get_development_auth] = development_override
    with TestClient(app) as client:
        yield client, calls, users


def test_request_code_never_sends_email_or_creates_user(development_client):
    client, calls, users = development_client
    response = client.post("/api/v1/auth/request-code", json={"email": "ayush@example.com"})
    assert response.status_code == 202
    assert response.json()["test_mode"] is True
    assert calls == []
    assert users == {}


def test_correct_test_code_uses_admin_and_real_token_exchange(development_client):
    client, calls, users = development_client
    for _ in range(2):
        response = client.post(
            "/api/v1/auth/verify-email", json={"email": "ayush@example.com", "token": "123456"}
        )
        assert response.status_code == 200
        assert response.json()["user"]["id"] == users["ayush@example.com"]["id"]
        assert response.json()["access_token"] == "issued-access-token"
        assert "sb_secret_test_admin" not in response.text
    assert len(users) == 1
    assert [request.url.path for request in calls] == [
        "/auth/v1/admin/generate_link",
        "/auth/v1/verify",
        "/auth/v1/admin/generate_link",
        "/auth/v1/verify",
    ]
    assert json.loads(calls[0].content)["data"]["briefready_test_user"] is True
    assert "123456" not in calls[1].content.decode()


def test_wrong_test_code_creates_no_accounts(development_client):
    client, calls, users = development_client
    response = client.post(
        "/api/v1/auth/verify-email", json={"email": "ayush@example.com", "token": "999999"}
    )
    assert response.status_code == 400
    assert calls == []
    assert users == {}


def test_real_emails_still_request_real_codes(development_client):
    client, calls, _ = development_client
    response = client.post("/api/v1/auth/request-code", json={"email": "member@gmail.com"})
    assert response.status_code == 202
    assert response.json()["test_mode"] is False
    assert calls[0].url.path == "/auth/v1/otp"


@pytest.mark.parametrize(
    "email", ["user@gmail.com", "user@example.com.attacker.org", "user@sub.example.com"]
)
def test_test_domain_is_exact(email):
    assert not DevelopmentAuth.handles(email)


def test_test_mode_cannot_start_in_production():
    with pytest.raises(ValidationError, match="cannot be enabled in production"):
        Settings(_env_file=None, environment="production", auth_test_mode=True)


@pytest.mark.parametrize("remote", [False, True])
def test_missing_key_and_remote_requests_fail_closed(remote):
    settings = Settings(_env_file=None, environment="test", auth_test_mode=True)
    settings.supabase_admin_key = None
    app = create_app(settings)
    app.dependency_overrides[get_auth_service] = lambda: SupabaseAuth(None)
    host = "198.51.100.2" if remote else "127.0.0.1"
    with TestClient(app, client=(host, 50000)) as client:
        response = client.post("/api/v1/auth/request-code", json={"email": "ayush@example.com"})
    assert response.status_code == (403 if remote else 503)


def test_test_mode_defaults_off():
    assert Settings(_env_file=None).auth_test_mode is False
