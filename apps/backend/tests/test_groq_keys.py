import asyncio
import json

import httpx
import pytest
from fastapi import HTTPException

from app.core.config import Settings
from app.services import attachment_reader, groq_planning
from app.services.groq_keys import with_groq_keys


def config(**values):
    return Settings(_env_file=None, groq_api_key=None, **values)


def valid_result():
    return {
        "plan": {"name": "Test", "summary": "Plan", "pages": [], "features": [],
                 "questions": [], "assumptions": [], "stage": "draft"},
        "reply": "Ready", "changed": True, "edits": [],
    }


def test_numbered_environment_keys_are_trimmed_deduplicated_and_masked(monkeypatch):
    values = [" private-one ", "private-two", " ", "private-one", "private-five"]
    for slot, value in enumerate(values, 1):
        monkeypatch.setenv(f"GROQ_API_KEY_{slot}", value)
    settings = config()
    assert [key.get_secret_value() for key in settings.groq_api_keys] == [
        "private-one", "private-two", "private-five",
    ]
    assert "private-" not in repr(settings)


def test_legacy_key_supplies_only_empty_first_slot():
    settings = Settings(_env_file=None, groq_api_key="legacy", groq_api_key_2="second")
    assert [key.get_secret_value() for key in settings.groq_api_keys] == ["legacy", "second"]
    settings = Settings(_env_file=None, groq_api_key="legacy", groq_api_key_1="first")
    assert [key.get_secret_value() for key in settings.groq_api_keys] == ["first"]


def test_five_keys_fail_over_in_order_and_stop_after_success(monkeypatch):
    settings = config(**{f"groq_api_key_{slot}": f"private-{slot}" for slot in range(1, 6)})
    original = httpx.AsyncClient
    calls = []

    def handler(request):
        key = request.headers["authorization"].removeprefix("Bearer ")
        calls.append(key)
        if key in {"private-1", "private-2"}:
            return httpx.Response(401 if key == "private-1" else 429)
        if key == "private-3":
            raise httpx.ReadTimeout("provider secret", request=request)
        content = "invalid JSON" if key == "private-4" else json.dumps(valid_result())
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(
        httpx, "AsyncClient", lambda **kw: original(**kw, transport=httpx.MockTransport(handler))
    )
    assert asyncio.run(groq_planning.generate(settings, {}))["reply"] == "Ready"
    assert calls == ["private-1", "private-2", "private-3", "private-4", "private-4", "private-5"]
    assert settings.groq_api_key is None


def test_wall_timeout_cancels_stalled_key_before_next_attempt(monkeypatch):
    settings = config(
        groq_api_key_1="slow", groq_api_key_2="working", groq_key_timeout_seconds=0.01
    )
    calls = []
    cancelled = []

    async def generate_once(settings, payload, provider):
        key = settings.groq_api_key.get_secret_value()
        calls.append(key)
        if key == "slow":
            try:
                await asyncio.sleep(10)
            finally:
                cancelled.append(key)
        return {**valid_result(), "model": settings.groq_model}

    monkeypatch.setattr(groq_planning, "generate_once", generate_once)
    assert asyncio.run(groq_planning.generate(settings, {}))["reply"] == "Ready"
    assert calls == ["slow", "working"]
    assert cancelled == ["slow"]


def test_exhausted_groq_keys_fall_back_to_adaption(monkeypatch):
    settings = config(groq_api_key_1="first", groq_api_key_2="second", adaption_api_key="adaption")
    original = httpx.AsyncClient
    calls = []

    def handler(request):
        calls.append(request.headers["authorization"])
        if request.url.host == "api.groq.com":
            return httpx.Response(401)
        return httpx.Response(
            200, json={"choices": [{"message": {"content": json.dumps(valid_result())}}]}
        )

    monkeypatch.setattr(
        httpx, "AsyncClient", lambda **kw: original(**kw, transport=httpx.MockTransport(handler))
    )
    assert asyncio.run(groq_planning.generate(settings, {}))["model"] == settings.adaption_model
    assert calls == ["Bearer first", "Bearer second", "Bearer adaption"]


@pytest.mark.parametrize("kind", ["audio", "image"])
def test_media_reading_uses_numbered_keys_and_fails_over(kind):
    settings = config(groq_api_key_1="rejected", groq_api_key_2="working")
    calls = []

    def handler(request):
        calls.append(request.headers["authorization"])
        if calls[-1] == "Bearer rejected":
            return httpx.Response(401)
        return httpx.Response(200, json={
            "text": "Reference", "choices": [{"message": {"content": "Reference"}}],
        })

    async def execute():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await attachment_reader.media_text(
                client, settings,
                {"kind": kind, "mimeType": "audio/webm" if kind == "audio" else "image/png"},
                b"reference",
            )

    assert asyncio.run(execute()) == "Reference"
    assert calls == ["Bearer rejected", "Bearer working"]


def test_caller_cancellation_does_not_try_another_key():
    calls = []

    async def execute():
        started = asyncio.Event()

        async def operation(key):
            calls.append(key.get_secret_value())
            started.set()
            await asyncio.sleep(10)

        task = asyncio.create_task(with_groq_keys(
            config(groq_api_key_1="first", groq_api_key_2="second"), operation
        ))
        await started.wait()
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(execute())
    assert calls == ["first"]


def test_all_timeouts_fail_safely():
    async def timeout(_):
        raise httpx.ReadTimeout("private-credentials")

    with pytest.raises(HTTPException) as failure:
        asyncio.run(with_groq_keys(config(groq_api_key_1="private-one"), timeout))
    assert failure.value.status_code == 503
    assert "private" not in failure.value.detail
