"""Validate targeted AI edits against the saved brief, without accepting file paths or bytes."""

import re
from pathlib import PurePath

from fastapi import HTTPException

from app.schemas.planning import ApplicationPlan, BriefEdit


def validate_edits(result: dict, payload: dict) -> dict:
    edits = result.get("edits", [])
    context = payload.get("context", {})
    details = {item["id"]: dict(item) for item in context.get("questions", [])}
    plan = result["plan"]
    for kind, prefix in (
        ("pages", "plan-page-"),
        ("features", "plan-feature-"),
        ("questions", "plan-question-"),
    ):
        for item in (payload.get("plan") or {}).get(kind, []):
            saved = details.get(prefix + item["id"])
            if (
                saved
                and saved.get("attachments")
                and not any(row["id"] == item["id"] for row in plan[kind])
            ):
                plan[kind].append(dict(item))
        for item in plan[kind]:
            details.setdefault(
                prefix + item["id"],
                {"id": prefix + item["id"], "section": kind.title(), "attachments": []},
            )
    details.setdefault("overview", {"id": "overview", "section": "Project", "attachments": []})
    added = {}
    for edit in edits:
        if edit["action"] == "add_detail":
            original = edit["targetId"]
            if not original or not re.fullmatch(r"[a-zA-Z0-9_-]{1,80}", original):
                raise HTTPException(502, "AI returned an invalid new detail ID.")
            added[original] = original if original.startswith("chat-") else f"chat-{original}"
    for edit in edits:
        if edit["action"] not in {"rename_section", "rename_file"} and edit["targetId"] in added:
            edit["targetId"] = added[edit["targetId"]]
    edits.sort(key=lambda edit: edit["action"] != "add_detail")
    if payload.get("operation") == "analyze" and edits:
        raise HTTPException(502, "The first AI step should analyze your request, not edit files.")
    for edit in edits:
        action, target, value = edit["action"], edit["targetId"], edit["value"]
        if action == "remove_all_pages":
            if target != "pages":
                raise HTTPException(502, "The bulk page removal must target pages.")
            plan["pages"] = []
            details = {
                identifier: item
                for identifier, item in details.items()
                if not identifier.startswith("plan-page-") and item["section"].casefold() != "pages"
            }
            continue
        if action.startswith("set_brief_"):
            if action == "set_brief_title":
                plan["name"] = value
            continue
        if action == "rename_section":
            matching = [item for item in details.values() if item["section"] == target]
            if not matching:
                raise HTTPException(502, "AI could not identify that section. Use its exact name.")
            for item in matching:
                item["section"] = value
            continue
        if action == "rename_file":
            files = [
                file
                for item in details.values()
                for file in item.get("attachments", [])
                if file["id"] == target
            ]
            if len(files) != 1:
                raise HTTPException(
                    502, "AI could not identify a unique attached file. Specify its name."
                )
            suffix = PurePath(files[0]["name"]).suffix
            if suffix and not PurePath(value).suffix:
                edit["value"] += suffix
            elif suffix and PurePath(value).suffix.lower() != suffix.lower():
                raise HTTPException(502, "A file rename must keep its original extension.")
            continue
        if action == "add_detail":
            if target in details or not target.startswith("chat-"):
                raise HTTPException(502, "AI returned a duplicate detail ID. Please retry.")
            details[target] = {"id": target, "section": "Project", "attachments": []}
            continue
        if target not in details:
            # Models sometimes return the plan item's ID instead of the document row ID.
            # Resolve only an unambiguous saved/generated identifier or exact display name.
            matches = {
                identifier
                for identifier, item in details.items()
                if str(item.get("label", "")).casefold() == str(target).casefold()
            }
            for source in (plan, payload.get("plan") or {}):
                for kind, prefix in (
                    ("pages", "plan-page-"),
                    ("features", "plan-feature-"),
                    ("questions", "plan-question-"),
                ):
                    for item in source.get(kind, []):
                        if item["id"] == target and prefix + item["id"] in details:
                            matches.add(prefix + item["id"])
            if len(matches) == 1:
                target = edit["targetId"] = matches.pop()
        if target not in details:
            raise HTTPException(502, "AI targeted a missing detail. Please use its exact name.")
        if action == "set_detail_section":
            details[target]["section"] = value
        if target == "overview" and action == "set_detail_notes":
            plan["summary"] = value
        for kind, prefix in (
            ("pages", "plan-page-"),
            ("features", "plan-feature-"),
            ("questions", "plan-question-"),
        ):
            if not target.startswith(prefix):
                continue
            identifier = target[len(prefix) :]
            if action == "remove_detail":
                plan[kind] = [item for item in plan[kind] if item["id"] != identifier]
            for item in plan[kind]:
                if item["id"] == identifier:
                    if action == "set_detail_name":
                        item["question" if kind == "questions" else "name"] = value
                    elif action == "set_detail_notes":
                        item["answer" if kind == "questions" else "purpose"] = value
        if action == "remove_detail":
            details.pop(target)
    if len(details) > 200:
        raise HTTPException(502, "This change would exceed the brief's detail limit.")
    try:
        result["plan"] = ApplicationPlan.model_validate(plan).model_dump()
        result["edits"] = [BriefEdit.model_validate(edit).model_dump() for edit in edits]
    except ValueError:
        raise HTTPException(
            502, "The requested edit exceeds the plan limits. Try a shorter value."
        ) from None
    return result
