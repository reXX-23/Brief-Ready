import asyncio
import json
from uuid import UUID, uuid4

import httpx
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.api.dependencies import get_account_deletion, get_auth_service
from app.core.config import Settings
from app.main import create_app
from app.services.account_deletion import AccountDeletion
from app.services.planning_jobs import PlanningJobs
from app.services.supabase_auth import SupabaseAuth

USER = str(uuid4())
WORKSPACE = str(uuid4())
OTHER = str(uuid4())
AUTH = {"Authorization": "Bearer user-token"}


@pytest.fixture
def deletion_client(tmp_path):
    state = {
        "files": [{"bucket": "workspace-files", "name": f"{WORKSPACE}/brief/file"}],
        "fail": None,
        "valid": True,
    }
    calls = []

    def public(request):
        if request.headers.get("authorization") != "Bearer user-token" or not state["valid"]:
            return httpx.Response(401, json={})
        return httpx.Response(200, json={"id": USER, "email": "delete@test.com"})

    def admin(request):
        calls.append(request)
        if state["fail"] and state["fail"] in request.url.path:
            return httpx.Response(500, json={"message": "private-provider-detail"})
        if request.url.path.endswith("account_deletion_manifest"):
            return httpx.Response(
                200,
                json={
                    "workspaceIds": [WORKSPACE],
                    "files": state["files"],
                },
            )
        if request.url.path.startswith("/storage/"):
            state["files"] = []
        return httpx.Response(200, json={})

    async def auth_override():
        async with httpx.AsyncClient(
            base_url="https://test.local/auth/v1/", transport=httpx.MockTransport(public)
        ) as client:
            yield SupabaseAuth(client)

    async def deletion_override():
        async with httpx.AsyncClient(
            base_url="https://test.local/", transport=httpx.MockTransport(admin)
        ) as client:
            yield AccountDeletion(client)

    settings = Settings(
        _env_file=None, environment="test", planning_database=str(tmp_path / "jobs.sqlite3")
    )
    app = create_app(settings)
    app.dependency_overrides[get_auth_service] = auth_override
    app.dependency_overrides[get_account_deletion] = deletion_override
    queue = PlanningJobs(settings)
    app.state.planning_jobs = queue
    queue.enqueue(USER, OTHER, str(uuid4()), {"expectedVersion": 1})
    queue.enqueue(OTHER, WORKSPACE, str(uuid4()), {"expectedVersion": 1})
    queue.enqueue(OTHER, OTHER, str(uuid4()), {"expectedVersion": 1})
    with TestClient(app) as client:
        yield client, state, calls, queue


def remove(client, body=None, headers=None):
    return client.request(
        "DELETE",
        "/api/v1/auth/account",
        json=body if body is not None else {"confirmation": "DELETE"},
        headers=AUTH if headers is None else headers,
    )


def test_deletes_verified_account_storage_then_jobs_then_auth(deletion_client):
    client, _, calls, queue = deletion_client
    response = remove(client)
    assert response.status_code == 204
    assert response.content == b""
    assert response.headers["cache-control"] == "no-store"
    assert [request.url.path for request in calls] == [
        "/rest/v1/rpc/account_deletion_manifest",
        "/storage/v1/object/workspace-files",
        "/rest/v1/rpc/account_deletion_manifest",
        f"/auth/v1/admin/users/{USER}",
    ]
    assert json.loads(calls[0].content) == {"p_user": USER}
    assert json.loads(calls[-1].content) == {"should_soft_delete": False}
    with queue.connect() as db:
        rows = db.execute("select owner,workspace from planning_jobs").fetchall()
    assert [tuple(row) for row in rows] == [(OTHER, OTHER)]


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer forged"}])
def test_rejects_missing_or_forged_token(deletion_client, headers):
    client, _, calls, _ = deletion_client
    assert remove(client, headers=headers).status_code == 401
    assert not calls


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"confirmation": "delete"},
        {"confirmation": "DELETE", "user_id": OTHER},
    ],
)
def test_requires_confirmation_and_rejects_target_user(deletion_client, body):
    client, _, calls, _ = deletion_client
    assert remove(client, body).status_code == 422
    assert not calls


@pytest.mark.parametrize("stage", ["account_deletion_manifest", "/storage/"])
def test_cleanup_failure_keeps_auth_and_jobs_and_can_retry(deletion_client, stage):
    client, state, calls, queue = deletion_client
    state["fail"] = stage
    response = remove(client)
    assert response.status_code == 503
    assert "private-provider-detail" not in response.text
    assert not any("/admin/users/" in request.url.path for request in calls)
    with queue.connect() as db:
        assert db.execute("select count(*) from planning_jobs").fetchone()[0] == 3
    state["fail"] = None
    assert remove(client).status_code == 204


def test_provider_delete_failure_is_not_reported_as_success(deletion_client):
    client, state, _, _ = deletion_client
    state["fail"] = "/admin/users/"
    response = remove(client)
    assert response.status_code == 503
    assert "private-provider-detail" not in response.text
    state["fail"] = None
    assert remove(client).status_code == 204


def test_missing_server_admin_key_is_safe(deletion_client):
    client, _, calls, _ = deletion_client
    client.app.dependency_overrides.pop(get_account_deletion)
    client.app.state.settings.supabase_admin_key = None
    assert remove(client).status_code == 503
    assert not calls


def test_network_failure_is_sanitized():
    async def run():
        def offline(request):
            raise httpx.ConnectError("secret-network-detail", request=request)

        async with httpx.AsyncClient(
            base_url="https://test.local/", transport=httpx.MockTransport(offline)
        ) as client:

            async def purge(_):
                raise AssertionError("Must not purge jobs after a network failure")

            with pytest.raises(HTTPException) as caught:
                await AccountDeletion(client).delete(UUID(USER), purge)
            assert caught.value.status_code == 503
            assert "secret-network-detail" not in caught.value.detail

    asyncio.run(run())


def test_active_planning_worker_is_stopped_before_its_data_is_removed(tmp_path):
    async def run():
        queue = PlanningJobs(
            Settings(_env_file=None, planning_database=str(tmp_path / "jobs.sqlite3"))
        )
        row = queue.enqueue(USER, WORKSPACE, str(uuid4()), {"expectedVersion": 1})
        started = asyncio.Event()

        async def worker():
            started.set()
            try:
                await asyncio.Event().wait()
            finally:
                with queue.connect() as db:
                    db.execute(
                        "update planning_jobs set result='late result' where id=?", (row["id"],)
                    )

        task = asyncio.create_task(worker())
        queue.tasks[row["id"]] = task
        await started.wait()
        await queue.delete_account(USER, [])
        assert task.cancelled()
        with queue.connect() as db:
            assert db.execute("select count(*) from planning_jobs").fetchone()[0] == 0

    asyncio.run(run())
