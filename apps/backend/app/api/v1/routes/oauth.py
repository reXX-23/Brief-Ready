"""MCP discovery and user-token validation through the existing Supabase adapter."""

import base64
import binascii
import json
import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path

from app.api.dependencies import AccessToken, AuthService, CurrentUser, get_request_settings
from app.core.config import Settings
from app.schemas.oauth import AuthorizationDecision, AuthorizationDetails, AuthorizationRedirect

router = APIRouter(prefix="/oauth", tags=["oauth"])
RequestSettings = Annotated[Settings, Depends(get_request_settings)]
AuthorizationId = Annotated[str, Path(min_length=16, max_length=128, pattern=r"^[A-Za-z0-9_-]+$")]


@router.get(
    "/authorizations/{authorization_id}",
    response_model=AuthorizationDetails | AuthorizationRedirect,
)
async def authorization_details(
    authorization_id: AuthorizationId, token: AccessToken, user: CurrentUser, auth: AuthService
):
    return await auth.get_authorization_details(str(authorization_id), token)


@router.post("/authorizations/{authorization_id}/consent", response_model=AuthorizationRedirect)
async def authorization_decision(
    authorization_id: AuthorizationId,
    payload: AuthorizationDecision,
    token: AccessToken,
    user: CurrentUser,
    auth: AuthService,
):
    if payload.decision == "approve":
        return await auth.approve_authorization(str(authorization_id), token)
    return await auth.deny_authorization(str(authorization_id), token)


@router.get("/resource")
def resource(settings: RequestSettings):
    if not settings.supabase_url:
        raise HTTPException(503, "Supabase OAuth is not configured")
    return {
        "resource": f"{str(settings.app_url).rstrip('/')}/api/mcp",
        "authorization_servers": [f"{str(settings.supabase_url).rstrip('/')}/auth/v1"],
        "bearer_methods_supported": ["header"],
        "scopes_supported": ["openid"],
        "resource_name": "BriefReady MCP",
    }


@router.get("/identity")
def identity(token: AccessToken, user: CurrentUser, settings: RequestSettings):
    # CurrentUser first validates this exact token with Supabase /auth/v1/user.
    # Only after that trusted check do we inspect its OAuth claims.
    try:
        if len(token) > 16384 or len(token.split(".")) != 3:
            raise ValueError
        payload = token.split(".")[1]
        claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
        issuer = f"{str(settings.supabase_url).rstrip('/')}/auth/v1"
        audience = claims.get("aud")
        if (
            claims.get("iss") != issuer
            or claims.get("sub") != str(user.id)
            or claims.get("role") != "authenticated"
            or not (
                audience == "authenticated"
                or isinstance(audience, list)
                and "authenticated" in audience
            )
            or not isinstance(claims.get("exp"), (int, float))
            or claims["exp"] <= time.time()
            or not isinstance(claims.get("client_id"), str)
            or not claims["client_id"].strip()
        ):
            raise ValueError
    except (ValueError, TypeError, AttributeError, binascii.Error):
        raise HTTPException(
            401, "Valid OAuth access token required", headers={"WWW-Authenticate": "Bearer"}
        ) from None
    return {"user_id": str(user.id), "client_id": claims["client_id"], "expires_at": claims["exp"]}
