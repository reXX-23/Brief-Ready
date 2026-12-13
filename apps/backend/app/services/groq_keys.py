"""Bounded failover across backend-only Groq credentials."""

import asyncio
from collections.abc import Awaitable, Callable
from typing import TypeVar

import httpx
from fastapi import HTTPException
from pydantic import SecretStr

from app.core.config import Settings

T = TypeVar("T")


async def with_groq_keys(settings: Settings, operation: Callable[[SecretStr], Awaitable[T]]) -> T:
    keys = settings.groq_api_keys
    if not keys:
        raise HTTPException(503, "Add GROQ_API_KEY_1 to the Python backend .env and restart it.")
    failure: HTTPException | None = None
    for key in keys:
        try:
            # Includes connection time and any structured-output retry for this key.
            return await asyncio.wait_for(operation(key), timeout=settings.groq_key_timeout_seconds)
        except (asyncio.TimeoutError, httpx.RequestError):
            failure = HTTPException(
                503, "Groq timed out or could not be reached. Retry this request."
            )
        except HTTPException as error:
            failure = error
    assert failure is not None
    raise failure
