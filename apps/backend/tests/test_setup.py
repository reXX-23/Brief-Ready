import json
from datetime import date, timedelta
from uuid import UUID

import httpx
import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import AccessToken, get_auth_service, get_setup_service
from app.core.config import Settings
from app.main import create_app
from app.repositories.profiles import ProfileRepository
from app.services.setup import SetupService
from app.services.supabase_auth import SupabaseAuth

OWNER = "11fa027f-eaf7-48bf-b915-dbf6b9c95e98"
OTHER = "9175ae65-5f2e-4ebd-a671-1ced49ffb13b"
FIELDS = {"name": "Ayush", "dob": "1998-05-12", "role": "Developer", "workspace": "My Studio"}


def empty_profile(owner):
    return {
        "id": owner,
        "display_name": "",
        "date_of_birth": None,
        "professional_role": None,
        "workspace_name": None,
        "onboarding_completed_at": None,
        "updated_at": "2026-12-11T12:00:00Z",
    }


@pytest.fixture
def setup_client():
    profiles = {OWNER: empty_profile(OWNER), OTHER: empty_profile(OTHER)}
    state = {"fail": False, "missing_schema": False}
    calls = []

    def handler(request):
        calls.append(request)
        assert request.headers["apikey"] == "public-test-key"
        actor = {"Bearer owner-token": OWNER, "Bearer other-token": OTHER}.get(
            request.headers.get("authorization")
        )
        if not actor:
            return httpx.Response(401, json={})
        if request.url.path.endswith("/user"):
            return httpx.Response(200, json={"id": actor, "email": "member@example.com"})
        if state["fail"]:
            raise httpx.ConnectError("private-provider-error", request=request)
        if state["missing_schema"]:
            return httpx.Response(400, json={"code": "42703", "message": "private-provider-error"})
        target = request.url.params["id"].removeprefix("eq.")
        # Simulated PostgreSQL own-profile RLS, independent of the query's target ID.
        if target != actor:
            return httpx.Response(200, json=[])
        if request.method == "PATCH":
            profiles[target].update(json.loads(request.content))
        return httpx.Response(200, json=[profiles[target]])

    async def auth_override():
        async with httpx.AsyncClient(
            base_url="https://test.supabase.co/auth/v1/",
            headers={"apikey": "public-test-key"},
            transport=httpx.MockTransport(handler),
        ) as client:
            yield SupabaseAuth(client)

    async def setup_override(token: AccessToken):
        async with httpx.AsyncClient(
            base_url="https://test.supabase.co/rest/v1/",
            headers={"apikey": "public-test-key", "Authorization": f"Bearer {token}"},
            transport=httpx.MockTransport(handler),
        ) as client:
            yield SetupService(ProfileRepository(client))

    app = create_app(Settings(_env_file=None, environment="test"))
    app.dependency_overrides[get_auth_service] = auth_override
    app.dependency_overrides[get_setup_service] = setup_override
    with TestClient(app, headers={"Authorization": "Bearer owner-token"}) as client:
        yield client, profiles, calls, state


def test_partial_progress_is_saved_and_loaded(setup_client):
    client, profiles, calls, _ = setup_client
    response = client.patch("/api/v1/setup", json={"name": "  Ayush  "})
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["name"] == "Ayush"
    assert response.json()["completed_at"] is None
    assert profiles[OWNER]["display_name"] == "Ayush"
    assert client.get("/api/v1/setup").json()["name"] == "Ayush"
    assert all(
        request.url.params["id"] == f"eq.{OWNER}"
        for request in calls
        if request.url.path.endswith("/profiles")
    )


def test_mobile_steps_persist_independently_before_completion(setup_client):
    client, profiles, _, _ = setup_client
    saved = {}
    for field, value in FIELDS.items():
        response = client.patch("/api/v1/setup", json={field: value})
        assert response.status_code == 200
        saved[field] = value
        assert response.json()["completed_at"] is None
        restored = client.get("/api/v1/setup")
        assert restored.status_code == 200
        for saved_field, saved_value in saved.items():
            assert restored.json()[saved_field] == saved_value

    assert profiles[OWNER]["onboarding_completed_at"] is None
    completed = client.post("/api/v1/setup/complete", json=saved)
    assert completed.status_code == 200
    assert completed.json()["completed_at"] is not None
    assert client.get("/api/v1/setup").json()["completed_at"] == completed.json()["completed_at"]


@pytest.mark.parametrize(
    "payload",
    [
        {"dob": (date.today() + timedelta(days=1)).isoformat()},
        {"name": " "},
        {"name": "a" * 81},
        {"workspace": ""},
        {"dob": None},
        {"role": "Administrator"},
        {"user_id": OTHER},
        {"completed_at": "2026-01-01T00:00:00Z"},
    ],
)
def test_invalid_fields_and_owner_spoofing_are_rejected(setup_client, payload):
    client, profiles, calls, _ = setup_client
    response = client.patch("/api/v1/setup", json=payload)
    assert response.status_code == 422
    assert profiles[OWNER] == empty_profile(OWNER)
    assert profiles[OTHER] == empty_profile(OTHER)
    assert not any(request.method == "PATCH" for request in calls)
    assert all("input" not in error for error in response.json()["detail"])


def test_completion_requires_all_fields(setup_client):
    client, profiles, _, _ = setup_client
    assert client.post("/api/v1/setup/complete", json={"workspace": "Studio"}).status_code == 422
    assert profiles[OWNER]["onboarding_completed_at"] is None


def test_completion_saves_all_fields_and_is_repeatable(setup_client):
    client, profiles, _, _ = setup_client
    first = client.post("/api/v1/setup/complete", json=FIELDS)
    assert first.status_code == 200
    assert first.json()["completed_at"] is not None
    assert profiles[OWNER]["workspace_name"] == "My Studio"
    second = client.post("/api/v1/setup/complete", json=FIELDS)
    assert second.status_code == 200
    assert second.json()["completed_at"] == first.json()["completed_at"]
    assert client.get("/api/v1/setup").json()["dob"] == FIELDS["dob"]
    assert profiles[OTHER] == empty_profile(OTHER)


def test_different_users_have_separate_progress(setup_client):
    client, _, _, _ = setup_client
    client.patch("/api/v1/setup", json={"name": "Owner"})
    headers = {"Authorization": "Bearer other-token"}
    assert client.get("/api/v1/setup", headers=headers).json()["name"] == ""
    client.patch("/api/v1/setup", json={"name": "Other"}, headers=headers)
    assert client.get("/api/v1/setup").json()["name"] == "Owner"


def test_database_failure_does_not_complete_or_mutate_profile(setup_client):
    client, profiles, _, state = setup_client
    state["fail"] = True
    response = client.post("/api/v1/setup/complete", json=FIELDS)
    assert response.status_code == 503
    assert "private-provider-error" not in response.text
    assert profiles[OWNER] == empty_profile(OWNER)


def test_missing_migration_has_safe_error(setup_client):
    client, _, _, state = setup_client
    state["missing_schema"] = True
    response = client.get("/api/v1/setup")
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "setup_schema_missing"
    assert "private-provider-error" not in response.text


def test_invalid_session_cannot_read_setup(setup_client):
    client, _, _, _ = setup_client
    assert (
        client.get("/api/v1/setup", headers={"Authorization": "Bearer invalid"}).status_code == 401
    )


@pytest.mark.anyio
async def test_repository_respects_rls_when_given_another_target():
    def handler(request):
        assert request.url.params["id"] == f"eq.{OTHER}"
        return httpx.Response(200, json=[])

    async with httpx.AsyncClient(
        base_url="https://test.supabase.co/rest/v1/", transport=httpx.MockTransport(handler)
    ) as client:
        from fastapi import HTTPException

        with pytest.raises(HTTPException) as error:
            await ProfileRepository(client).update(UUID(OTHER), {"display_name": "Changed"})
        assert error.value.status_code == 404
