from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Response

from app.api.dependencies import CurrentUser, WorkspaceServiceDependency
from app.schemas.workspace import (
    BriefDocument,
    SaveBrief,
    SourceDocument,
    WorkspaceName,
    WorkspaceSnapshot,
    WorkspaceSummary,
)

router = APIRouter(prefix="/workspaces", tags=["workspaces"])


@router.get("", response_model=list[WorkspaceSummary])
async def list_workspaces(user: CurrentUser, service: WorkspaceServiceDependency):
    return await service.repository.list_workspaces()


@router.post("", status_code=201, response_model=WorkspaceSummary)
async def create_workspace(
    payload: WorkspaceName, user: CurrentUser, service: WorkspaceServiceDependency
):
    return await service.repository.create_workspace(payload.name)


@router.patch("/{workspace_id}", response_model=WorkspaceSummary)
async def rename_workspace(
    workspace_id: UUID,
    payload: WorkspaceName,
    user: CurrentUser,
    service: WorkspaceServiceDependency,
):
    return await service.repository.rename_workspace(workspace_id, payload.name)


@router.post("/current", response_model=WorkspaceSnapshot, response_model_exclude_none=True)
async def current_workspace(user: CurrentUser, service: WorkspaceServiceDependency):
    return await service.current()


@router.get("/{workspace_id}", response_model=WorkspaceSnapshot, response_model_exclude_none=True)
async def get_workspace(workspace_id: UUID, user: CurrentUser, service: WorkspaceServiceDependency):
    return await service.get(workspace_id)


@router.post(
    "/{workspace_id}/briefs",
    status_code=201,
    response_model=BriefDocument,
    response_model_exclude_none=True,
)
async def create_brief(
    workspace_id: UUID,
    payload: BriefDocument,
    user: CurrentUser,
    service: WorkspaceServiceDependency,
):
    return await service.save(workspace_id, payload, None)


@router.put(
    "/{workspace_id}/briefs/{brief_id}",
    response_model=BriefDocument,
    response_model_exclude_none=True,
)
async def save_brief(
    workspace_id: UUID,
    brief_id: UUID,
    payload: SaveBrief,
    user: CurrentUser,
    service: WorkspaceServiceDependency,
):
    if payload.document.id != brief_id:
        raise HTTPException(422, "Brief ID does not match the request")
    return await service.save(workspace_id, payload.document, payload.expectedVersion)


@router.delete("/{workspace_id}/briefs/{brief_id}", status_code=204)
async def delete_brief(
    workspace_id: UUID,
    brief_id: UUID,
    user: CurrentUser,
    service: WorkspaceServiceDependency,
    version: int = Query(ge=1),
):
    await service.delete(workspace_id, brief_id, version)
    return Response(status_code=204)


@router.post("/{workspace_id}/sources", status_code=201, response_model=SourceDocument)
async def create_source(
    workspace_id: UUID,
    payload: SourceDocument,
    user: CurrentUser,
    service: WorkspaceServiceDependency,
):
    return await service.add_source(workspace_id, payload)
