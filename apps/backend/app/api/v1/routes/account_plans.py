from typing import Literal

from fastapi import APIRouter

from app.api.dependencies import CurrentUser, WorkspaceServiceDependency
from app.services.account_plans import AccountPlans

router = APIRouter(prefix="/plans", tags=["account plans"])


@router.get("")
async def account_plan(user: CurrentUser, service: WorkspaceServiceDependency):
    return await AccountPlans(service.repository).get()


@router.post("/intro")
async def acknowledge_intro(user: CurrentUser, service: WorkspaceServiceDependency):
    return await service.repository.request("POST", "rpc/mark_plan_intro_seen", body={})


@router.post("/bonus")
async def claim_bonus(user: CurrentUser, service: WorkspaceServiceDependency):
    return await service.repository.request("POST", "rpc/claim_free_prompt_bonus", body={})


@router.post("/features/{feature}")
async def require_feature(
    feature: Literal["files", "briefImages", "preview", "export", "templates"],
    user: CurrentUser,
    service: WorkspaceServiceDependency,
):
    await AccountPlans(service.repository).require(feature)
    return {"allowed": True}
