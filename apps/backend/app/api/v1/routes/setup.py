from fastapi import APIRouter

from app.api.dependencies import CurrentUser, SetupServiceDependency
from app.schemas.setup import SetupComplete, SetupPatch, SetupResponse

router = APIRouter(prefix="/setup", tags=["account setup"])


@router.get("", response_model=SetupResponse)
async def get_setup(user: CurrentUser, service: SetupServiceDependency):
    return await service.get(user.id)


@router.patch("", response_model=SetupResponse)
async def save_setup(payload: SetupPatch, user: CurrentUser, service: SetupServiceDependency):
    return await service.save(user.id, payload)


@router.post("/complete", response_model=SetupResponse)
async def complete_setup(
    payload: SetupComplete, user: CurrentUser, service: SetupServiceDependency
):
    return await service.complete(user.id, payload)
