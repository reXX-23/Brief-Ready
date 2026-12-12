"""MCP data API, using the requesting user's token and existing RLS."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.dependencies import CurrentUser, WorkspaceServiceDependency, get_request_settings
from app.core.config import Settings
from app.schemas.mcp import BriefList, BriefRead, BriefWrite, CreateBrief, UpdateBrief
from app.services.mcp_briefs import McpBriefService, drafting_rules, public_brief

router = APIRouter(prefix="/mcp", tags=["mcp"])
RequestSettings = Annotated[Settings, Depends(get_request_settings)]


@router.get("/workspaces")
async def list_workspaces(user: CurrentUser, service: WorkspaceServiceDependency):
    return await McpBriefService(service, "").workspaces()


@router.get("/brief-rules")
def get_brief_rules(user: CurrentUser):
    return drafting_rules()


@router.post(
    "/briefs",
    response_model=BriefWrite,
    response_model_exclude_none=True,
    response_model_exclude_unset=True,
)
async def create_brief(
    payload: CreateBrief,
    user: CurrentUser,
    service: WorkspaceServiceDependency,
    settings: RequestSettings,
):
    return await McpBriefService(service, str(settings.app_url)).create(payload)


@router.patch(
    "/briefs/{brief_id}",
    response_model=BriefWrite,
    response_model_exclude_none=True,
    response_model_exclude_unset=True,
)
async def update_brief(
    brief_id: UUID,
    payload: UpdateBrief,
    user: CurrentUser,
    service: WorkspaceServiceDependency,
    settings: RequestSettings,
):
    return await McpBriefService(service, str(settings.app_url)).update(brief_id, payload)


@router.get("/briefs", response_model=BriefList)
async def list_briefs(
    user: CurrentUser,
    service: WorkspaceServiceDependency,
    workspace_id: UUID | None = None,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=1_000_000),
):
    # The repository uses this user's bearer token, never the admin key. briefs_read
    # calls brief_access(id): workspace membership OR an explicit brief guest grant.
    rows = await service.repository.request(
        "GET",
        "briefs",
        params={
            "select": "id,workspace_id,version,updated_at,created_at:document->>createdAt,"
            "title:document->>title,category:document->>category",
            "order": "updated_at.desc,id.asc",
            "limit": str(limit + 1),
            "offset": str(offset),
            **({"workspace_id": f"eq.{workspace_id}"} if workspace_id else {}),
        },
    )
    return {
        "briefs": [
            {
                "brief_id": row["id"],
                **{
                    key: row[key]
                    for key in (
                        "workspace_id",
                        "title",
                        "category",
                        "version",
                        "created_at",
                        "updated_at",
                    )
                },
            }
            for row in rows[:limit]
        ],
        "next_offset": offset + limit if len(rows) > limit else None,
    }


@router.get("/briefs/{brief_id}", response_model=BriefRead, response_model_exclude_none=True)
async def read_brief(brief_id: UUID, user: CurrentUser, service: WorkspaceServiceDependency):
    # The same authorization function used by the website's RLS policies.
    allowed = await service.repository.request(
        "POST",
        "rpc/brief_access",
        body={"p_brief": str(brief_id), "p_write": False},
    )
    if allowed is not True:
        # Identical response for nonexistent and inaccessible IDs.
        raise HTTPException(404, "Brief not found or access is denied")
    rows = await service.repository.request(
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
    can_edit = await service.repository.request(
        "POST", "rpc/brief_access", body={"p_brief": str(brief_id), "p_write": True}
    )
    return {**public_brief(rows[0]), "can_edit": can_edit is True}
