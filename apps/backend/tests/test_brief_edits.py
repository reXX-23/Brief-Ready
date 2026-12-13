import asyncio
from copy import deepcopy

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.core.config import Settings
from app.schemas.planning import BriefEdit
from app.services import groq_planning
from app.services.brief_edits import validate_edits


def data(edits):
    plan = {
        "name": "Store",
        "summary": "Online store",
        "stage": "draft",
        "pages": [{"id": "home", "name": "Home", "purpose": "Browse products", "selected": True}],
        "features": [],
        "questions": [],
        "assumptions": [],
    }
    payload = {
        "operation": "revise",
        "plan": deepcopy(plan),
        "context": {
            "questions": [
                {
                    "id": "plan-page-home",
                    "section": "Pages",
                    "attachments": [{"id": "file-one", "name": "original.png"}],
                }
            ]
        },
    }
    return {"plan": plan, "edits": edits}, payload


def edit(action, target, value):
    return BriefEdit(action=action, targetId=target, value=value).model_dump()


def test_explicit_edits_sync_plan_names_notes_and_custom_pills():
    result, payload = data(
        [
            edit("set_brief_title", None, "North Store"),
            edit("set_detail_name", "plan-page-home", "Shop"),
            edit("set_detail_notes", "plan-page-home", "Browse this season's collection"),
            edit("set_category_label", "plan-page-home", "Storefront"),
            edit("set_status_label", "plan-page-home", "Client approved"),
        ]
    )
    updated = validate_edits(result, payload)
    assert updated["plan"]["name"] == "North Store"
    assert updated["plan"]["pages"][0]["name"] == "Shop"
    assert updated["plan"]["pages"][0]["purpose"] == "Browse this season's collection"
    assert len(updated["edits"]) == 5


def test_file_renaming_only_uses_an_existing_file_and_keeps_extension():
    result, payload = data([edit("rename_file", "file-one", "storefront")])
    assert validate_edits(result, payload)["edits"][0]["value"] == "storefront.png"
    result, payload = data([edit("rename_file", "other-file", "storefront.png")])
    with pytest.raises(HTTPException):
        validate_edits(result, payload)
    result, payload = data([edit("rename_file", "file-one", "storefront.exe")])
    with pytest.raises(HTTPException):
        validate_edits(result, payload)


def test_generated_requirements_support_domain_tables_and_keep_moves_on_rename():
    result, payload = data([])
    result["plan"]["features"] = [
        {"id": "calories", "name": "Calorie tracking", "purpose": "Log meals and daily totals",
         "selected": True, "section": "Nutrition & hydration"},
        {"id": "coaching", "name": "AI coaching", "purpose": "Future scope, after launch",
         "selected": True, "section": "Future scope"},
    ]
    result["edits"] = [edit("rename_section", "Nutrition & hydration", "Nutrition")]
    validated = validate_edits(result, payload)
    assert validated["plan"]["features"][0]["section"] == "Nutrition"
    assert validated["plan"]["features"][1]["section"] == "Future scope"
    # Section edits must update the structured plan so a later revision cannot
    # silently put the item back in the old table.
    validated["edits"] = [edit("set_detail_section", "plan-feature-calories", "Daily tracking")]
    assert validate_edits(validated, payload)["plan"]["features"][0]["section"] == "Daily tracking"


def test_generated_domain_table_can_be_removed_without_removing_other_requirements():
    result, payload = data([edit("remove_section", "Future scope", "")])
    result["plan"]["features"] = [
        {"id": "calories", "name": "Calorie tracking", "purpose": "Log meals",
         "selected": True, "section": "Nutrition"},
        {"id": "coaching", "name": "AI coaching", "purpose": "Future release",
         "selected": True, "section": "Future scope"},
    ]
    validated = validate_edits(result, payload)
    assert [item["id"] for item in validated["plan"]["features"]] == ["calories"]


def test_new_details_can_receive_pills_but_missing_targets_fail():
    result, payload = data(
        [
            edit("add_detail", "chat-delivery", "Delivery policy"),
            edit("set_status_label", "chat-delivery", "Needs review"),
        ]
    )
    assert validate_edits(result, payload)["edits"][1]["value"] == "Needs review"
    result, payload = data([edit("set_detail_notes", "unknown", "New notes")])
    with pytest.raises(HTTPException):
        validate_edits(result, payload)


def test_unique_plan_ids_and_new_detail_ids_are_canonicalized():
    result, payload = data(
        [
            edit("set_status_label", "home", "Approved"),
            edit("set_detail_section", "delivery", "Requirements"),
            edit("add_detail", "delivery", "Delivery policy"),
        ]
    )
    updated = validate_edits(result, payload)
    assert updated["edits"][0]["targetId"] == "chat-delivery"
    assert updated["edits"][1]["targetId"] == "plan-page-home"
    assert updated["edits"][2]["targetId"] == "chat-delivery"


def test_remove_all_pages_includes_renamed_and_attached_pages_only():
    result, payload = data([edit("remove_all_pages", "pages", "")])
    result["plan"]["pages"] = []
    payload["context"]["questions"][0]["section"] = "Storefront"
    payload["context"]["questions"].append({"id": "custom-page", "section": "Pages"})
    result["plan"]["features"] = [
        {"id": "checkout", "name": "Checkout", "purpose": "Pay", "selected": True}
    ]
    updated = validate_edits(result, payload)
    assert updated["plan"]["pages"] == []
    assert updated["plan"]["features"][0]["id"] == "checkout"
    assert updated["plan"]["summary"] == "Online store"


@pytest.mark.parametrize(
    "instruction", ["Remove all pages", "please delete all the pages!", "Remove all pages please"]
)
def test_explicit_bulk_removal_does_not_depend_on_ai(instruction, monkeypatch):
    _, payload = data([])
    payload["instruction"] = instruction

    async def unexpected(*_):
        raise AssertionError("Exact bulk commands should not need an AI request")

    monkeypatch.setattr(groq_planning, "generate_once", unexpected)
    result = asyncio.run(groq_planning.generate(Settings(_env_file=None), payload))
    assert result["plan"]["pages"] == []
    assert result["edits"][0]["action"] == "remove_all_pages"


@pytest.mark.parametrize(
    "action,value",
    [
        ("rename_file", "../secret.png"),
        ("set_detail_tone", "red"),
        ("set_status_label", "x" * 41),
        ("set_detail_name", ""),
    ],
)
def test_invalid_edits_are_rejected(action, value):
    with pytest.raises(ValidationError):
        edit(action, "detail", value)


def test_empty_sections_clear_remove_and_reorder():
    result, payload = data(
        [
            edit("add_section", "Requirements", "Requirements"),
            edit("reorder_sections", "sections", '["Requirements","Pages"]'),
        ]
    )
    assert len(validate_edits(result, payload)["edits"]) == 2
    for action in ("clear_section", "remove_section"):
        result, payload = data([edit(action, "Pages", "")])
        assert validate_edits(result, payload)["plan"]["pages"] == []
    result, payload = data([edit("reorder_details", "Pages", '["missing"]')])
    with pytest.raises(HTTPException):
        validate_edits(result, payload)


def test_duplicate_with_files_then_move_and_bulk_properties():
    result, payload = data(
        [
            edit("duplicate_detail", "plan-page-home", "chat-copy"),
            edit("set_detail_section", "chat-copy", "Later release"),
            edit("set_detail_priority", "chat-copy", "Later"),
            edit("set_detail_links", "chat-copy", '["https://example.com/reference"]'),
            edit("move_file", "chat-copy-file-0", "plan-page-home"),
            edit("remove_file", "file-one", ""),
        ]
    )
    assert len(validate_edits(result, payload)["edits"]) == 6
    assert len(payload["context"]["questions"][0]["attachments"]) == 1


def test_attachment_destination_limits_and_invalid_references():
    result, payload = data([edit("move_file", "file-one", "missing")])
    with pytest.raises(HTTPException):
        validate_edits(result, payload)


def test_priority_and_milestone_can_be_cleared():
    assert edit("set_detail_priority", "row", "")["value"] == ""
    assert edit("set_detail_milestone", "row", "")["value"] == ""
    with pytest.raises(ValidationError):
        edit("set_detail_milestone", "row", "x" * 81)
    result, payload = data([edit("set_detail_links", "plan-page-home", '["javascript:alert(1)"]')])
    with pytest.raises(HTTPException):
        validate_edits(result, payload)
