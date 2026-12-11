"""Opt-in live check for targeted brief edits; uses synthetic content only."""

import asyncio

from app.core.config import get_settings
from app.services.groq_planning import generate


async def main():
    plan = {
        "name": "Store",
        "summary": "Online clothing store",
        "stage": "draft",
        "pages": [{"id": "home", "name": "Home", "purpose": "Browse products", "selected": True}],
        "features": [],
        "questions": [],
        "assumptions": [],
    }
    payload = {
        "operation": "revise",
        "plan": plan,
        "context": {
            "title": "Store",
            "request": "Online clothing store",
            "answers": {},
            "questions": [
                {
                    "id": "plan-page-home",
                    "label": "Home",
                    "section": "Pages",
                    "attachments": [{"id": "file-one", "name": "screenshot.png"}],
                }
            ],
        },
        "instruction": "Rename Store to North Store. Rename Home to Shop. Rename the Pages "
        "section Store pages. Set Shop's category pill to Storefront, purple, "
        "and status pill to Client approved. Rename screenshot.png to storefront.png. "
        "Add a Delivery policy detail in Requirements with notes Local delivery only.",
    }
    result = await generate(get_settings(), payload)
    actions = {edit["action"] for edit in result["edits"]}
    assert {
        "rename_file",
        "set_status_label",
        "set_category_label",
        "rename_section",
        "add_detail",
    } <= actions
    assert result["plan"]["name"] == "North Store"
    assert result["plan"]["pages"][0]["name"] == "Shop"
    print(f"Validated targeted edits: {len(result['edits'])}; brief and detail names updated.")


if __name__ == "__main__":
    asyncio.run(main())
