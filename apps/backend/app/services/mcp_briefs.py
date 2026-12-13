"""MCP writes use the editor document and user-scoped, versioned database operations."""

import hashlib
import json
from copy import deepcopy
from datetime import datetime, timezone
from uuid import UUID, uuid4

from fastapi import HTTPException
from pydantic import ValidationError

from app.schemas.mcp import CreateBrief, NewDetail, UpdateBrief
from app.schemas.workspace import BriefDocument
from app.services.workspaces import WorkspaceService


def drafting_rules():
    return {
        "schema_version": 1,
        "categories": ["Website", "App", "Design", "Campaign"],
        "statuses": ["confirmed", "unclear", "missing", "draft", "in-progress", "ready"],
        "priorities": ["Must-have", "Should-have", "Later"],
        "detail_fields": list(NewDetail.model_fields),
        "limits": {"details": 200, "sections": 200, "links_per_detail": 20, "pills_per_detail": 20},
        "storage": {
            "details": "questions, identified by stable id",
            "notes": "answers[detail.id]",
            "sections": "section names on detail rows and the brief sections list",
        },
        "workflow": [
            "List workspaces and choose one with can_create=true. Ask if the choice is ambiguous.",
            "Ask only essential missing questions; record unknowns without inventing commitments.",
            "Draft grouped requirements, screens, features and open questions in conversation.",
            "Use prepare_brief for an unsaved draft; let the user press Save to BriefReady.",
            "Show the proposed content or change summary and obtain user approval before writing.",
            "Use a unique idempotency_key per approved creation; reuse it for exact retries.",
            "Read the current brief before edits. Use its version as expected_version.",
            "Target detail_id; send only changed fields. Omitted fields and files are preserved.",
            "Use add_details for new rows and remove_detail_ids only for explicit removals.",
            "On version conflict, read again and review the revised changes before retrying.",
            "Return the saved version, editor_url and preview_url after a successful write.",
        ],
        "unsupported": [
            "attachment writes",
            "membership changes",
            "custom property types",
            "column customization",
        ],
        "clearing_properties": (
            "Use null for optional status, priority, milestone, tone or labels; [] for links or pills. "
            "hiddenPills hides built-in pills without clearing their values; [] shows them again."
        ),
    }


def without_file_capabilities(value):
    """Also cover attachment references in planning undo/restore snapshots."""
    if isinstance(value, dict):
        return {
            key: without_file_capabilities(item)
            for key, item in value.items()
            if key not in {"dataUrl", "storagePath"}
        }
    if isinstance(value, list):
        return [without_file_capabilities(item) for item in value]
    return value


def public_brief(row: dict):
    document = without_file_capabilities(row["document"])
    document["version"] = row["version"]
    return {
        "brief_id": row["id"],
        "workspace_id": row["workspace_id"],
        "version": row["version"],
        "document": document,
    }


def validated_document(document: dict):
    try:
        validated = BriefDocument.model_validate(document)
        # Validate without filling defaults into untouched rows or attachment references.
        return {**document, "title": validated.title}
    except ValidationError as error:
        # Do not leak attachment paths or complete saved documents via validation errors.
        raise HTTPException(
            422, "Invalid brief content or supported content limits exceeded"
        ) from error


class McpBriefService:
    def __init__(self, workspace: WorkspaceService, app_url: str):
        self.repository = workspace.repository
        self.app_url = app_url.rstrip("/")

    async def workspaces(self):
        rows = await self.repository.list_workspaces()
        result = []
        for row in rows:
            allowed = await self.repository.request(
                "POST",
                "rpc/workspace_access",
                body={"p_workspace": row["id"], "p_write": True},
            )
            result.append(
                {"workspace_id": row["id"], "name": row["name"], "can_create": allowed is True}
            )
        return {"workspaces": result}

    def result(self, row: dict):
        result = public_brief(row)
        path = f"{self.app_url}/dashboard/briefs/{row['id']}"
        query = f"?workspace={row['workspace_id']}"
        return {
            **result,
            "can_edit": True,
            "editor_url": path + query,
            "preview_url": path + "/preview" + query,
        }

    async def create(self, payload: CreateBrief):
        await self.repository.require_write_access(payload.workspace_id)
        data = payload.model_dump(mode="json")
        # Client keys and content, not generated timestamps or IDs, define an exact retry.
        fingerprint = hashlib.sha256(
            json.dumps(data, sort_keys=True, separators=(",", ":")).encode()
        ).hexdigest()
        questions, answers = [], {}
        for detail in payload.details:
            question = detail.model_dump(mode="json", exclude_none=True)
            answers[detail.id] = question.pop("notes")
            questions.append(question)
        document = validated_document(
            {
                "id": str(uuid4()),
                "title": payload.title,
                "request": payload.request,
                "category": payload.category,
                "createdAt": datetime.now(timezone.utc).isoformat(),
                "questions": questions,
                "answers": answers,
                "sections": list(
                    dict.fromkeys(
                        [*payload.sections, *(detail.section for detail in payload.details)]
                    )
                ),
            }
        )
        row = await self.repository.request(
            "POST",
            "rpc/create_mcp_brief",
            body={
                "p_workspace": str(payload.workspace_id),
                "p_key": payload.idempotency_key,
                "p_fingerprint": fingerprint,
                "p_document": document,
            },
        )
        return self.result(row)

    async def update(self, brief_id: UUID, payload: UpdateBrief):
        # Authorization is checked before fetching any private document and again by the save RPC.
        allowed = await self.repository.request(
            "POST",
            "rpc/brief_access",
            body={"p_brief": str(brief_id), "p_write": True},
        )
        if allowed is not True:
            raise HTTPException(403, "Brief edit access is denied")
        rows = await self.repository.request(
            "GET",
            "briefs",
            params={
                "id": f"eq.{brief_id}",
                "select": "id,workspace_id,version,document",
                "limit": "1",
            },
        )
        if not rows:
            raise HTTPException(404, "Brief not found or access is denied")
        row = rows[0]
        if row["version"] != payload.expected_version:
            raise HTTPException(409, "This brief changed. Read it again before retrying")
        document = deepcopy(row["document"])
        # Legacy briefs without questions use the same defaults as the editor.
        if document.get("questions") is None:
            from app.services.mcp_defaults import DEFAULT_QUESTIONS

            document["questions"] = deepcopy(DEFAULT_QUESTIONS)
        questions = {question["id"]: question for question in document["questions"]}
        for detail in payload.add_details:
            if detail.id in questions:
                raise HTTPException(422, "A detail with that ID already exists")
            question = detail.model_dump(mode="json", exclude_none=True)
            document.setdefault("answers", {})[detail.id] = question.pop("notes")
            document["questions"].append(question)
            questions[detail.id] = question
            if (document.get("planning") or {}).get("hiddenDetailIds"):
                document["planning"]["hiddenDetailIds"] = [
                    identifier for identifier in document["planning"]["hiddenDetailIds"]
                    if identifier != detail.id
                ]
        removed = set(payload.remove_detail_ids)
        if removed - questions.keys():
            raise HTTPException(422, "A detail selected for removal does not exist")
        if removed:
            document["questions"] = [
                question for question in document["questions"] if question["id"] not in removed
            ]
            for identifier in removed:
                document.setdefault("answers", {}).pop(identifier, None)
                questions.pop(identifier)
            planning = document.get("planning")
            if planning:
                planning["hiddenDetailIds"] = list(
                    dict.fromkeys([*planning.get("hiddenDetailIds", []), *sorted(removed)])
                )
                for group, prefix in (
                    ("pages", "plan-page-"),
                    ("features", "plan-feature-"),
                    ("questions", "plan-question-"),
                ):
                    plan = planning.get("plan") or {}
                    if group in plan:
                        plan[group] = [
                            item for item in plan[group] if prefix + item["id"] not in removed
                        ]
        if payload.sections is not None:
            document["sections"] = payload.sections
        for field in payload.model_fields_set & {"title", "request", "category"}:
            document[field] = getattr(payload, field)
        for detail in payload.details:
            question = questions.get(detail.detail_id)
            if question is None:
                raise HTTPException(422, f"Detail ID not found: {detail.detail_id}")
            changes = detail.changes.model_dump(exclude_unset=True)
            if "notes" in changes:
                document.setdefault("answers", {})[detail.detail_id] = changes.pop("notes")
            for field, value in changes.items():
                if value is None:
                    question.pop(field, None)
                else:
                    question[field] = value
            self.sync_plan(
                document, detail.detail_id, detail.changes.model_dump(exclude_unset=True)
            )
        document["sections"] = list(
            dict.fromkeys(
                [
                    *document.get("sections", []),
                    *(question["section"] for question in questions.values()),
                ]
            )
        )
        if "title" in payload.model_fields_set and (document.get("planning") or {}).get("plan"):
            document["planning"]["plan"]["name"] = document["title"]
        # No attachment upload/signing: keep stored references and never expose file capabilities.
        body = validated_document(document)
        saved = await self.repository.save_brief(
            UUID(row["workspace_id"]), brief_id, body, payload.expected_version
        )
        return self.result(saved)

    @staticmethod
    def sync_plan(document: dict, detail_id: str, changes: dict):
        plan = (document.get("planning") or {}).get("plan")
        if not plan:
            return
        if detail_id == "overview" and "notes" in changes:
            plan["summary"] = changes["notes"]
        for group, prefix, label_key, notes_key in (
            ("pages", "plan-page-", "name", "purpose"),
            ("features", "plan-feature-", "name", "purpose"),
            ("questions", "plan-question-", "question", "answer"),
        ):
            for item in plan.get(group, []):
                if prefix + item["id"] == detail_id:
                    if "label" in changes:
                        item[label_key] = changes["label"]
                    if "notes" in changes:
                        item[notes_key] = changes["notes"]
