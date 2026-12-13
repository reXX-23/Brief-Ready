import asyncio
import json
from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

import httpx
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import SecretStr, ValidationError

from app.api.dependencies import get_access_token, get_current_user, get_workspace_service
from app.core.config import Settings
from app.main import create_app
from app.schemas.auth import AuthUser
from app.schemas.planning import PlanResult
from app.services import groq_planning, planning_jobs
from app.services.planning_jobs import PlanningJobs


def result():
    return {
        "plan": {
            "name": "Clothing shop",
            "summary": "An online clothing store.",
            "pages": [],
            "features": [],
            "questions": [{"id": "payments", "question": "Which payment methods?", "answer": ""}],
            "assumptions": [],
            "stage": "clarifying",
        },
        "reply": "Which payment methods should shoppers use?",
        "changed": True,
    }


def settings(tmp_path):
    return Settings(
        _env_file=None,
        environment="test",
        groq_api_key="private-test-key",
        supabase_url="https://project.test",
        supabase_key="public-test-key",
        planning_database=str(tmp_path / "jobs.sqlite3"),
    )


@pytest.fixture
def planning(tmp_path, monkeypatch):
    app = create_app(settings(tmp_path))
    owner, workspace, brief = str(uuid4()), str(uuid4()), str(uuid4())
    state = {"allowed": True, "owner": owner}

    class Repository:
        async def require_write_access(self, *_):
            if not state["allowed"]:
                raise HTTPException(403, "Workspace access is denied")

        async def request(self, *_args, **_kwargs):
            if len(_args) > 1 and _args[1] == "rpc/require_plan_feature":
                feature = _kwargs["body"]["p_feature"]
                state.setdefault("requested_features", []).append(feature)
                if state.get("free") and feature == "files":
                    raise HTTPException(
                        402,
                        detail={
                            "code": "plan_required",
                            "feature": "files",
                            "message": "AI attachments require a paid plan.",
                        },
                    )
                return None
            if len(_args) > 1 and _args[1] in ("rpc/reserve_ai_prompt", "rpc/refund_ai_prompt"):
                state.setdefault("plan_calls", []).append(_args[1])
                if _args[1] == "rpc/reserve_ai_prompt" and state.get("quota_blocked"):
                    raise HTTPException(
                        402,
                        detail={
                            "code": "plan_required",
                            "feature": "prompts",
                            "message": "No prompts left",
                        },
                    )
                return {"plan": "premium"}
            return [
                {
                    "id": brief,
                    "workspace_id": workspace,
                    "version": 1,
                    "document": {
                        "request": "Build a clothing store",
                        "category": "Website",
                        "questions": state.get("questions", []),
                    },
                }
            ]

    app.dependency_overrides[get_current_user] = lambda: AuthUser(
        id=state["owner"], email="owner@example.com", email_confirmed_at=datetime.now(timezone.utc)
    )
    app.dependency_overrides[get_access_token] = lambda: "private-user-token"
    app.dependency_overrides[get_workspace_service] = lambda: SimpleNamespace(
        repository=Repository()
    )
    monkeypatch.setattr(PlanningJobs, "resume", lambda *_: None)
    with TestClient(app) as client:
        yield client, state, f"/api/v1/workspaces/{workspace}/briefs/{brief}/planning/jobs", app


def test_free_brief_image_permission_does_not_enable_ai_attachment_reading(planning):
    client, state, path, app = planning
    state["free"] = True
    state["questions"] = [
        {
            "id": "reference",
            "attachments": [
                {
                    "id": "image",
                    "kind": "image",
                    "mimeType": "image/png",
                    "storagePath": "private/images/reference",
                }
            ],
        }
    ]
    response = client.post(path, json={"operation": "analyze", "expectedVersion": 1})
    assert response.status_code == 402
    assert response.json()["detail"]["feature"] == "files"
    assert state["requested_features"] == ["files"]
    assert not state.get("plan_calls")
    assert not hasattr(app.state, "planning_jobs")


def test_jobs_authorization_deduplication_versions_and_cancel(planning):
    client, state, path, _ = planning
    payload = {"operation": "analyze", "expectedVersion": 1}
    first = client.post(path, json=payload)
    assert first.status_code == 202
    identifier = first.json()["id"]
    assert client.post(path, json=payload).json()["id"] == identifier
    assert client.get(path).json()["id"] == identifier
    assert client.post(path, json={**payload, "expectedVersion": 2}).status_code == 409
    assert client.delete(f"{path}/{identifier}").json()["status"] == "cancelled"
    assert client.get(f"{path}/{identifier}").json()["status"] == "cancelled"
    state["owner"] = str(uuid4())
    assert client.get(f"{path}/{identifier}").status_code == 404
    state["allowed"] = False
    assert client.post(path, json=payload).status_code == 403


def test_exhausted_prompt_reservation_cannot_resume_a_queued_job(planning):
    client, state, path, app = planning
    state["quota_blocked"] = True
    response = client.post(path, json={"operation": "analyze", "expectedVersion": 1})
    assert response.status_code == 402
    assert response.json()["detail"]["feature"] == "prompts"
    assert client.get(path).json()["status"] == "cancelled"
    assert app.state.planning_jobs.tasks == {}


def test_cancelling_a_completed_job_does_not_refund_its_prompt(planning):
    client, state, path, app = planning
    created = client.post(path, json={"operation": "analyze", "expectedVersion": 1}).json()
    assert "reservation_secret" not in created
    with app.state.planning_jobs.connect() as database:
        database.execute("update planning_jobs set status='ready' where id=?", (created["id"],))
    response = client.delete(f"{path}/{created['id']}")
    assert response.json()["status"] == "ready"
    assert "rpc/refund_ai_prompt" not in state["plan_calls"]


def test_missing_key_is_explicit(planning):
    client, _, path, app = planning
    app.state.settings.groq_api_key = None
    app.state.settings.adaption_api_key = None
    response = client.post(path, json={"operation": "analyze", "expectedVersion": 1})
    assert response.status_code == 503
    assert "GROQ_API_KEY" in response.json()["detail"]


def test_queue_survives_recreation_without_storing_tokens(tmp_path):
    config = settings(tmp_path)
    row = PlanningJobs(config).enqueue("user", "workspace", "brief", {"expectedVersion": 1})
    reopened = PlanningJobs(config)
    assert reopened.get(row["id"], "user", "workspace", "brief")["status"] == "queued"
    assert reopened.current("user", "workspace", "brief", 2) is None
    assert "private-test-key" not in json.dumps(row)
    assert "token" not in json.dumps(row)


def test_worker_rechecks_access_and_persists_result(tmp_path, monkeypatch):
    real_client = httpx.AsyncClient
    calls = []

    def transport(request):
        calls.append(request.url.path)
        return httpx.Response(200, json=True)

    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda **kwargs: real_client(**kwargs, transport=httpx.MockTransport(transport)),
    )

    async def generate(*_):
        return {**result(), "model": "test-model"}

    monkeypatch.setattr(planning_jobs, "generate", generate)

    async def execute():
        queue = PlanningJobs(settings(tmp_path))
        owner, workspace, brief = map(str, (uuid4(), uuid4(), uuid4()))
        row = queue.enqueue(owner, workspace, brief, {"expectedVersion": 1})
        queue.resume(row, "private-user-token")
        await asyncio.gather(*list(queue.tasks.values()))
        finished = queue.get(row["id"], owner, workspace, brief)
        assert finished["status"] == "ready"
        assert queue.present(finished)["result"]["plan"]["name"] == "Clothing shop"
        assert finished["attempts"] == 1
        assert "private-user-token" not in json.dumps(finished)

    asyncio.run(execute())
    assert calls == ["/rest/v1/rpc/workspace_access", "/rest/v1/rpc/reserve_ai_prompt"]


@pytest.mark.parametrize("status", [200, 401, 429])
def test_groq_schema_and_safe_errors(tmp_path, monkeypatch, status):
    real_client = httpx.AsyncClient

    def transport(request):
        data = json.loads(request.content)
        assert data["response_format"]["json_schema"]["strict"] is True
        assert "tools" not in data and "stream" not in data
        return httpx.Response(
            status,
            json={
                "choices": [{"message": {"content": json.dumps(result())}}],
                "error": {"message": "private-provider-details"},
            },
        )

    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda **kwargs: real_client(**kwargs, transport=httpx.MockTransport(transport)),
    )
    if status == 200:
        assert (
            asyncio.run(groq_planning.generate(settings(tmp_path), {}))["plan"]["stage"]
            == "clarifying"
        )
    else:
        with pytest.raises(HTTPException) as failure:
            asyncio.run(groq_planning.generate(settings(tmp_path), {}))
        assert "private-provider-details" not in failure.value.detail


def test_duplicate_ids_are_rejected():
    value = result()
    value["plan"]["questions"] *= 2
    with pytest.raises(ValidationError):
        PlanResult.model_validate(value)


def test_manual_names_answers_and_deleted_items_are_preserved():
    previous = result()["plan"]
    proposed = result()
    previous["name"] = "My own store name"
    previous["questions"][0]["answer"] = "Cards only"
    proposed["plan"]["pages"] = [
        {"id": "removed", "name": "Unwanted page", "purpose": "", "selected": True}
    ]
    merged = groq_planning.preserve_manual(
        proposed, {"plan": previous, "manualEdits": ["name", "questions:payments", "pages:removed"]}
    )
    assert merged["plan"]["name"] == "My own store name"
    assert merged["plan"]["questions"][0]["answer"] == "Cards only"
    assert merged["plan"]["pages"] == []


def test_invalid_structured_output_is_retried_once(tmp_path, monkeypatch):
    original = httpx.AsyncClient
    calls = []

    def handler(request):
        calls.append(request)
        if len(calls) == 1:
            return httpx.Response(400, json={"error": {"code": "json_validate_failed"}})
        return httpx.Response(
            200, json={"choices": [{"message": {"content": json.dumps(result())}}]}
        )

    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda **kwargs: original(**kwargs, transport=httpx.MockTransport(handler)),
    )
    assert asyncio.run(groq_planning.generate(settings(tmp_path), {}))["plan"]["name"]
    assert len(calls) == 2


def test_invalid_response_never_becomes_a_ready_plan(tmp_path, monkeypatch):
    original = httpx.AsyncClient
    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda **kwargs: original(
            **kwargs,
            transport=httpx.MockTransport(
                lambda _: httpx.Response(
                    200, json={"choices": [{"message": {"content": "not JSON"}}]}
                )
            ),
        ),
    )
    with pytest.raises(HTTPException) as error:
        asyncio.run(groq_planning.generate(settings(tmp_path), {}))
    assert error.value.status_code == 502


def test_adaption_only_configuration_can_enqueue(planning):
    client, _, path, app = planning
    app.state.settings.groq_api_key = None
    app.state.settings.adaption_api_key = SecretStr("private-adaption-key")
    assert client.post(path, json={"operation": "analyze", "expectedVersion": 1}).status_code == 202


def test_numbered_groq_key_without_legacy_key_can_enqueue(planning):
    client, _, path, app = planning
    app.state.settings.groq_api_key = None
    app.state.settings.groq_api_key_5 = SecretStr("private-fifth-key")
    assert client.post(path, json={"operation": "analyze", "expectedVersion": 1}).status_code == 202


def test_adaption_key_environment_alias_and_blank_keys(monkeypatch):
    monkeypatch.setenv("ADAPTION_API_KEY", "  private-adaption-key  ")
    config = Settings(_env_file=None, groq_api_key="   ")
    assert config.adaption_api_key.get_secret_value() == "private-adaption-key"
    assert config.groq_api_key is None
    assert "private-adaption-key" not in repr(config)


@pytest.mark.parametrize("failure", [401, 402, 403, 404, 429, 500, "timeout", "invalid"])
def test_groq_failure_uses_adaption_with_its_own_key(tmp_path, monkeypatch, failure):
    config = settings(tmp_path)
    config.adaption_api_key = SecretStr("private-adaption-key")
    original = httpx.AsyncClient
    calls = []

    def handler(request):
        calls.append(request.url.host)
        body = json.loads(request.content)
        if request.url.host == "api.groq.com":
            assert request.headers["Authorization"] == "Bearer private-test-key"
            if failure == "timeout":
                raise httpx.ReadTimeout("private-provider-details", request=request)
            if failure == "invalid":
                return httpx.Response(200, json={"choices": [{"message": {"content": "invalid"}}]})
            return httpx.Response(failure, json={"error": {"message": "private-provider-details"}})
        assert request.url.path == "/api/v1/chat/completions"
        assert request.headers["Authorization"] == "Bearer private-adaption-key"
        assert body["model"] == config.adaption_model
        assert body["response_format"]["json_schema"]["strict"] is True
        assert body["max_completion_tokens"] == 8000
        return httpx.Response(
            200, json={"choices": [{"message": {"content": json.dumps(result())}}]}
        )

    monkeypatch.setattr(
        httpx, "AsyncClient", lambda **kw: original(**kw, transport=httpx.MockTransport(handler))
    )
    response = asyncio.run(groq_planning.generate(config, {}))
    assert response["model"] == config.adaption_model
    expected_attempts = 2 if failure == "invalid" else 1
    assert calls == ["api.groq.com"] * expected_attempts + ["api.prod.adaptionlabs.ai"]


@pytest.mark.parametrize("primary", ["groq", "adaption"])
def test_successful_primary_does_not_call_fallback(tmp_path, monkeypatch, primary):
    config = settings(tmp_path)
    config.adaption_api_key = SecretStr("private-adaption-key")
    config.planning_primary_provider = primary
    original = httpx.AsyncClient
    calls = []

    def handler(request):
        calls.append(request.url.host)
        return httpx.Response(
            200, json={"choices": [{"message": {"content": json.dumps(result())}}]}
        )

    monkeypatch.setattr(
        httpx, "AsyncClient", lambda **kw: original(**kw, transport=httpx.MockTransport(handler))
    )
    assert asyncio.run(groq_planning.generate(config, {}))["model"] == getattr(
        config, f"{primary}_model"
    )
    assert calls == ["api.groq.com" if primary == "groq" else "api.prod.adaptionlabs.ai"]


def test_adaption_failure_falls_back_to_groq(tmp_path, monkeypatch):
    config = settings(tmp_path)
    config.adaption_api_key = SecretStr("private-adaption-key")
    config.planning_primary_provider = "adaption"
    original = httpx.AsyncClient
    calls = []

    def handler(request):
        calls.append(request.url.host)
        if request.url.host == "api.prod.adaptionlabs.ai":
            return httpx.Response(402, json={"error": {"message": "private-provider-details"}})
        return httpx.Response(
            200, json={"choices": [{"message": {"content": json.dumps(result())}}]}
        )

    monkeypatch.setattr(
        httpx, "AsyncClient", lambda **kw: original(**kw, transport=httpx.MockTransport(handler))
    )
    assert asyncio.run(groq_planning.generate(config, {}))["model"] == config.groq_model
    assert calls == ["api.prod.adaptionlabs.ai", "api.groq.com"]


def test_adaption_works_without_groq_key(tmp_path, monkeypatch):
    config = settings(tmp_path)
    config.groq_api_key = None
    config.adaption_api_key = SecretStr("private-adaption-key")
    original = httpx.AsyncClient

    def handler(request):
        assert request.url.host == "api.prod.adaptionlabs.ai"
        return httpx.Response(
            200, json={"choices": [{"message": {"content": json.dumps(result())}}]}
        )

    monkeypatch.setattr(
        httpx, "AsyncClient", lambda **kw: original(**kw, transport=httpx.MockTransport(handler))
    )
    assert asyncio.run(groq_planning.generate(config, {}))["model"] == config.adaption_model


@pytest.mark.parametrize("invalid", [False, True])
def test_both_providers_fail_safely_and_attempts_are_bounded(tmp_path, monkeypatch, invalid):
    config = settings(tmp_path)
    config.adaption_api_key = SecretStr("private-adaption-key")
    original = httpx.AsyncClient
    calls = []

    def handler(request):
        calls.append(request.url.host)
        return httpx.Response(
            200 if invalid else 402,
            json={"error": "private-provider-details private-adaption-key private-test-key"},
        )

    monkeypatch.setattr(
        httpx, "AsyncClient", lambda **kw: original(**kw, transport=httpx.MockTransport(handler))
    )
    with pytest.raises(HTTPException) as error:
        asyncio.run(groq_planning.generate(config, {}))
    assert len(calls) == (4 if invalid else 2)
    assert error.value.status_code == (502 if invalid else 503)
    assert "Groq and Adaption" in error.value.detail
    assert "private-" not in error.value.detail
