from collections.abc import AsyncIterator
from typing import Annotated

import httpx
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import ValidationError

from app.core.config import Settings
from app.repositories.profiles import ProfileRepository
from app.repositories.workspaces import WorkspaceRepository
from app.schemas.auth import AuthUser
from app.services.account_deletion import AccountDeletion
from app.services.development_auth import DevelopmentAuth
from app.services.invitations import InvitationService
from app.services.setup import SetupService
from app.services.supabase_auth import SupabaseAuth
from app.services.workspace_files import WorkspaceFiles
from app.services.workspaces import WorkspaceService

bearer_scheme = HTTPBearer(auto_error=False)


def get_request_settings(request: Request) -> Settings:
    return request.app.state.settings


async def get_auth_service(
    settings: Annotated[Settings, Depends(get_request_settings)],
) -> AsyncIterator[SupabaseAuth]:
    if not settings.supabase_url or not settings.supabase_key:
        raise HTTPException(503, "Supabase Auth is not configured on this server")
    key = settings.supabase_key.get_secret_value()
    if not key or key.startswith("sb_secret_"):
        raise HTTPException(503, "Configure a Supabase publishable or anon key")
    async with httpx.AsyncClient(
        base_url=f"{str(settings.supabase_url).rstrip('/')}/auth/v1/",
        headers={"apikey": key},
        timeout=httpx.Timeout(15.0, connect=5.0),
        follow_redirects=False,
    ) as client:
        yield SupabaseAuth(client)


def get_access_token(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> str:
    if credentials is None:
        raise HTTPException(401, "Bearer token required", headers={"WWW-Authenticate": "Bearer"})
    return credentials.credentials


AuthService = Annotated[SupabaseAuth, Depends(get_auth_service)]
AccessToken = Annotated[str, Depends(get_access_token)]


async def get_development_auth(
    request: Request,
    settings: Annotated[Settings, Depends(get_request_settings)],
    public: AuthService,
) -> AsyncIterator[DevelopmentAuth | None]:
    if not settings.auth_test_mode:
        yield None
        return
    local = request.client is not None and request.client.host in ("127.0.0.1", "::1")
    key = settings.supabase_admin_key.get_secret_value() if settings.supabase_admin_key else ""
    if not key or key.startswith("sb_publishable_"):
        yield DevelopmentAuth(public, None, local=local)
        return
    headers = {"apikey": key}
    # Legacy service_role keys are JWTs. Modern secret keys belong only in apikey.
    if key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {key}"
    async with httpx.AsyncClient(
        base_url=f"{str(settings.supabase_url).rstrip('/')}/auth/v1/",
        headers=headers,
        timeout=httpx.Timeout(15.0, connect=5.0),
        follow_redirects=False,
    ) as client:
        yield DevelopmentAuth(public, SupabaseAuth(client), local=local)


DevelopmentAuthService = Annotated[DevelopmentAuth | None, Depends(get_development_auth)]


async def get_current_user(token: AccessToken, auth: AuthService) -> AuthUser:
    data = await auth.request("GET", "user", operation="user", token=token)
    try:
        return AuthUser.model_validate(data)
    except ValidationError:
        raise HTTPException(502, "Authentication returned an invalid user") from None


CurrentUser = Annotated[AuthUser, Depends(get_current_user)]


async def get_account_deletion(
    user: CurrentUser,
    settings: Annotated[Settings, Depends(get_request_settings)],
) -> AsyncIterator[AccountDeletion]:
    # Verify the current user before opening a privileged client.
    key = settings.supabase_admin_key.get_secret_value() if settings.supabase_admin_key else ""
    if not settings.supabase_url or not key or key.startswith("sb_publishable_"):
        raise HTTPException(503, "Account deletion is not configured. Please contact support.")
    headers = {"apikey": key}
    if key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {key}"
    async with httpx.AsyncClient(
        base_url=f"{str(settings.supabase_url).rstrip('/')}/",
        headers=headers,
        timeout=httpx.Timeout(20, connect=5),
        follow_redirects=False,
    ) as client:
        yield AccountDeletion(client)


AccountDeletionService = Annotated[AccountDeletion, Depends(get_account_deletion)]


async def get_setup_service(
    token: AccessToken,
    settings: Annotated[Settings, Depends(get_request_settings)],
) -> AsyncIterator[SetupService]:
    if not settings.supabase_url or not settings.supabase_key:
        raise HTTPException(503, "Account setup storage is not configured")
    async with httpx.AsyncClient(
        base_url=f"{str(settings.supabase_url).rstrip('/')}/rest/v1/",
        headers={
            "apikey": settings.supabase_key.get_secret_value(),
            "Authorization": f"Bearer {token}",
        },
        timeout=httpx.Timeout(15.0, connect=5.0),
        follow_redirects=False,
    ) as client:
        yield SetupService(ProfileRepository(client))


SetupServiceDependency = Annotated[SetupService, Depends(get_setup_service)]


async def get_workspace_service(
    token: AccessToken,
    settings: Annotated[Settings, Depends(get_request_settings)],
) -> AsyncIterator[WorkspaceService]:
    if not settings.supabase_url or not settings.supabase_key:
        raise HTTPException(503, "Workspace storage is not configured")
    base = str(settings.supabase_url).rstrip("/")
    headers = {
        "apikey": settings.supabase_key.get_secret_value(),
        "Authorization": f"Bearer {token}",
    }
    async with httpx.AsyncClient(
        base_url=f"{base}/rest/v1/", headers=headers, timeout=20
    ) as database:
        async with httpx.AsyncClient(
            base_url=f"{base}/storage/v1/", headers=headers, timeout=20
        ) as storage:
            yield WorkspaceService(WorkspaceRepository(database), WorkspaceFiles(storage, base))


WorkspaceServiceDependency = Annotated[WorkspaceService, Depends(get_workspace_service)]


def get_invitation_service(
    workspace: WorkspaceServiceDependency,
    settings: Annotated[Settings, Depends(get_request_settings)],
):
    return InvitationService(workspace.repository, str(settings.app_url))


InvitationServiceDependency = Annotated[InvitationService, Depends(get_invitation_service)]
