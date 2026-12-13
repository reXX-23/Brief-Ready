"""Opt-in live regression check. Makes one planning call; does not save any brief."""

import asyncio

from fastapi import HTTPException

from app.core.config import get_settings
from app.services.groq_planning import generate

REQUEST = """I want to build a modern fitness and wellness app that helps users improve
their health, track daily activities, and achieve personal fitness goals. Track
calories, meals, protein, water, steps, workouts, and weight progress. Personalize
fitness and nutrition recommendations based on goals and lifestyle. Include a
dashboard with daily progress, weekly reports, achievements, rewards, community,
and fitness challenges. Use a minimal, premium, intuitive design with light and
dark modes. Support secure authentication, cloud synchronization, health-platform
integrations, scalability, security, Android and iOS. AI coaching and premium
subscriptions are future scope. Launch the initial version quickly and affordably.
Organize this into separate requirement tables. Do not invent a budget or deadline.
"""


async def main():
    try:
        result = await generate(get_settings(), {
            "operation": "analyze",
            "context": {"request": REQUEST, "questions": [], "sections": []},
            "history": [],
        })
    except HTTPException as error:
        print(f"Planning failed ({error.status_code}): {error.detail}")
        raise SystemExit(1) from None
    plan = result["plan"]
    rows = [*plan["pages"], *plan["features"]]
    sections = list(dict.fromkeys(row.get("section") for row in rows))
    print(f"Stage: {plan['stage']}; rows: {len(rows)}; model: {result['model']}")
    for section in sections:
        print(f"  {section or '(no table)'}: {sum(row.get('section') == section for row in rows)}")
    if plan["stage"] != "draft" or len(rows) < 15 or len(sections) < 6 or None in sections:
        raise SystemExit("Detailed fitness request did not produce a grouped draft.")
    print("Live fitness planning check passed. No brief was saved.")


if __name__ == "__main__":
    asyncio.run(main())
