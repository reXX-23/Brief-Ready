import json
from uuid import UUID

import httpx
from fastapi import HTTPException


class WorkspaceRepository:
    def __init__(self, client: httpx.AsyncClient):
        self.client = client

    async def request(self, method: str, path: str, *, body=None, params=None):
        try:
            result = await self.client.request(method, path, json=body, params=params)
        except httpx.RequestError:
            raise HTTPException(503, "Workspace storage is unavailable") from None
        if not result.is_success:
            try:
                data = result.json()
            except ValueError:
                data = {}
            code = data.get("code") if isinstance(data, dict) else None
            if code == "PT402":
                try:
                    detail = json.loads(data.get("message", ""))
                except (TypeError, ValueError):
                    detail = {}
                raise HTTPException(
                    402,
                    detail={
                        "code": "plan_required",
                        "feature": detail.get("feature", "prompts"),
                        "message": detail.get(
                            "message", "This feature is not included in your plan."
                        ),
                    },
                )
            if code == "PT409":
                raise HTTPException(409, "Idempotency key was already used for different content")
            if code == "PT410":
                raise HTTPException(
                    410, "The original brief was deleted. Use a new idempotency key"
                )
            if code in ("PGRST202", "PGRST204", "PGRST205", "42P01", "42703"):
                raise HTTPException(
                    503,
                    detail={
                        "code": "workspace_schema_missing",
                        "message": "Apply the workspace storage migration",
                    },
                )
            if code in ("40001", "23505"):
                raise HTTPException(
                    409, "This brief changed. Reload the saved version before retrying"
                )
            if code == "P0002":
                raise HTTPException(404, "Brief not found")
            if result.status_code == 401:
                raise HTTPException(401, "Invalid or expired session")
            if code == "42501" or result.status_code == 403:
                raise HTTPException(403, "Workspace access is denied")
            raise HTTPException(503, "Workspace storage could not complete this request")
        if not result.content:
            return None
        try:
            return result.json()
        except ValueError:
            raise HTTPException(502, "Invalid response from workspace storage") from None

    async def require_write_access(self, workspace_id: UUID, brief_id: UUID | None = None):
        allowed = await self.request(
            "POST",
            "rpc/workspace_access",
            body={
                "p_workspace": str(workspace_id),
                "p_write": True,
            },
        )
        if allowed is not True and brief_id:
            allowed = await self.request(
                "POST", "rpc/brief_access", body={"p_brief": str(brief_id), "p_write": True}
            )
        if allowed is not True:
            raise HTTPException(403, "Workspace access is denied")

    async def ensure_personal(self):
        return await self.request("POST", "rpc/ensure_personal_workspace", body={})

    async def list_workspaces(self):
        return await self.request(
            "GET", "workspaces", params={"select": "id,name", "order": "created_at.asc"}
        )

    async def create_workspace(self, name: str):
        return await self.request("POST", "rpc/create_workspace", body={"p_name": name})

    async def rename_workspace(self, workspace_id: UUID, name: str):
        return await self.request(
            "POST", "rpc/rename_workspace", body={"p_workspace": str(workspace_id), "p_name": name}
        )

    async def snapshot(self, workspace_id: UUID):
        identifier = str(workspace_id)
        rows = await self.request("GET", "workspaces", params={"id": f"eq.{identifier}"})
        if not rows:
            raise HTTPException(404, "Workspace not found")
        briefs = await self.request(
            "GET", "briefs", params={"workspace_id": f"eq.{identifier}", "order": "updated_at.desc"}
        )
        sources = await self.request(
            "GET",
            "workspace_sources",
            params={"workspace_id": f"eq.{identifier}", "order": "created_at.desc"},
        )
        members = await self.request(
            "GET",
            "workspace_members",
            params={
                "workspace_id": f"eq.{identifier}",
                "select": "user_id,role",
            },
        )
        return {**rows[0], "briefs": briefs, "sources": sources, "members": members}

    async def save_brief(
        self, workspace_id: UUID, brief_id: UUID, document: dict, version: int | None
    ):
        return await self.request(
            "POST",
            "rpc/save_workspace_brief",
            body={
                "p_workspace": str(workspace_id),
                "p_brief": str(brief_id),
                "p_document": document,
                "p_expected_version": version,
            },
        )

    async def delete_brief(self, workspace_id: UUID, brief_id: UUID, version: int):
        await self.request(
            "POST",
            "rpc/delete_workspace_brief",
            body={
                "p_workspace": str(workspace_id),
                "p_brief": str(brief_id),
                "p_expected_version": version,
            },
        )

    async def add_source(self, workspace_id: UUID, source: dict):
        return await self.request(
            "POST",
            "rpc/add_workspace_source",
            body={
                "p_workspace": str(workspace_id),
                "p_id": source["id"],
                "p_name": source["name"],
                "p_text": source["text"],
            },
        )
