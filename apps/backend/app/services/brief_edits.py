"""Validate targeted AI edits against the saved brief, without accepting file paths or bytes."""

import json
import re
from copy import deepcopy
from pathlib import PurePath

from fastapi import HTTPException

from app.schemas.planning import ApplicationPlan, BriefEdit


def validate_edits(result: dict, payload: dict) -> dict:
    edits = result.get("edits", [])
    context = payload.get("context", {})
    details = {item["id"]: deepcopy(item) for item in context.get("questions", [])}
    sections = list(
        dict.fromkeys(context.get("sections", []) + [item["section"] for item in details.values()])
    )
    plan = result["plan"]
    hidden = set(context.get("hiddenDetailIds", []))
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
            if prefix + item["id"] in hidden or item.get("selected") is False:
                continue
            details.setdefault(
                prefix + item["id"],
                {"id": prefix + item["id"],
                 "section": item.get("section") or kind.title(), "attachments": []},
            )
            if kind != "questions" and item.get("section"):
                details[prefix + item["id"]]["section"] = item["section"]
            section = details[prefix + item["id"]]["section"]
            if section not in sections:
                sections.append(section)
    if "overview" not in hidden:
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
        if action == "add_section":
            if value in sections:
                raise HTTPException(502, "That table already exists.")
            sections.append(value)
            continue
        if action in {"remove_section", "clear_section"}:
            if target not in sections:
                raise HTTPException(502, "AI targeted a missing table.")
            removed = {key for key, item in details.items() if item["section"] == target}
            details = {key: item for key, item in details.items() if key not in removed}
            for kind, prefix in (
                ("pages", "plan-page-"),
                ("features", "plan-feature-"),
                ("questions", "plan-question-"),
            ):
                plan[kind] = [item for item in plan[kind] if prefix + item["id"] not in removed]
            if action == "remove_section":
                sections.remove(target)
            continue
        if action in {"reorder_sections", "reorder_details", "set_detail_links"}:
            try:
                values = json.loads(value)
            except ValueError:
                raise HTTPException(502, "AI returned an invalid list.") from None
            if not isinstance(values, list) or any(not isinstance(item, str) for item in values):
                raise HTTPException(502, "AI returned an invalid list.")
            if action == "set_detail_links":
                if (
                    target not in details
                    or len(values) > 20
                    or any(
                        len(url) > 2000 or not url.startswith(("http://", "https://"))
                        for url in values
                    )
                ):
                    raise HTTPException(502, "AI returned invalid reference links.")
            else:
                expected = (
                    sections
                    if action == "reorder_sections"
                    else [key for key, item in details.items() if item["section"] == target]
                )
                if len(values) != len(set(values)) or set(values) != set(expected):
                    raise HTTPException(
                        502, "Reordering must include every current item exactly once."
                    )
            continue
        if action in {"remove_file", "move_file"}:
            owners = [
                item
                for item in details.values()
                if any(file["id"] == target for file in item.get("attachments", []))
            ]
            if len(owners) != 1:
                raise HTTPException(502, "AI targeted a missing or ambiguous attachment.")
            owner = owners[0]
            file = next(file for file in owner["attachments"] if file["id"] == target)
            if action == "move_file":
                if value not in details:
                    raise HTTPException(502, "Attachment destination does not exist.")
                if details[value] is owner:
                    continue
                if len(details[value].get("attachments", [])) >= 4:
                    raise HTTPException(502, "Destination already has four attachments.")
                details[value].setdefault("attachments", []).append(file)
            owner["attachments"] = [f for f in owner["attachments"] if f["id"] != target]
            continue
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
            if target not in sections:
                raise HTTPException(502, "AI could not identify that section. Use its exact name.")
            for item in matching:
                item["section"] = value
            matching_ids = {item["id"] for item in matching}
            for kind, prefix in (("pages", "plan-page-"), ("features", "plan-feature-")):
                for item in plan[kind]:
                    if prefix + item["id"] in matching_ids:
                        item["section"] = value
            sections = list(dict.fromkeys(value if name == target else name for name in sections))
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
        if action == "duplicate_detail":
            if not re.fullmatch(r"chat-[a-zA-Z0-9_-]{1,70}", value) or value in details:
                raise HTTPException(502, "A duplicate needs a unique chat-prefixed detail ID.")
            clone = deepcopy(details[target])
            clone["id"] = value
            for index, file in enumerate(clone.get("attachments", [])):
                file["id"] = f"{value}-file-{index}"
            details[value] = clone
            continue
        if action == "set_detail_section":
            details[target]["section"] = value
            if value not in sections:
                sections.append(value)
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
                    elif action == "set_detail_section" and kind != "questions":
                        item["section"] = value
        if action == "remove_detail":
            details.pop(target)
    if len(details) > 200 or len(sections) > 200:
        raise HTTPException(502, "This change would exceed the brief's detail limit.")
    try:
        result["plan"] = ApplicationPlan.model_validate(plan).model_dump()
        result["edits"] = [BriefEdit.model_validate(edit).model_dump() for edit in edits]
    except ValueError:
        raise HTTPException(
            502, "The requested edit exceeds the plan limits. Try a shorter value."
        ) from None
    return result
