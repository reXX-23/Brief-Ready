"""Small opt-in live provider check; reads the backend .env without printing credentials."""

import asyncio

import httpx
from fastapi import HTTPException

from app.core.config import get_settings
from app.services.groq_planning import generate


async def main():
    settings = get_settings()
    original = httpx.AsyncClient

    async def diagnose(response):
        if not response.is_success:
            await response.aread()
            data = response.json()
            code = (data.get("error") or {}).get("code", "unspecified")
            print(f"Provider status: {response.status_code}; error code: {code}")

    class DiagnosticClient(original):
        def __init__(self, **kwargs):
            super().__init__(**kwargs, event_hooks={"response": [diagnose]})

    httpx.AsyncClient = DiagnosticClient
    try:
        analysis = await generate(
            settings,
            {"operation": "analyze", "context": {"request": "Build an online clothing store"}},
        )
        print(
            f"Analysis: {analysis['plan']['stage']}; "
            f"questions: {len(analysis['plan']['questions'])}"
        )
        plan = await generate(
            settings,
            {
                "operation": "revise",
                "plan": analysis["plan"],
                "instruction": "Use card payments and local delivery. "
                "Generate the plan with explicit assumptions.",
            },
        )
        print(
            f"Generation: {plan['plan']['stage']}; pages: {len(plan['plan']['pages'])}; "
            f"features: {len(plan['plan']['features'])}; model: {plan['model']}"
        )
    except HTTPException as error:
        print(f"Provider check failed: {error.detail}")
        raise SystemExit(1) from None


if __name__ == "__main__":
    asyncio.run(main())
