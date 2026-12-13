from fastapi import APIRouter, Request, Response, status

from app.api.dependencies import (
    AccessToken,
    AccountDeletionService,
    AuthService,
    CurrentUser,
    DevelopmentAuthService,
)
from app.schemas.auth import (
    AuthUser,
    DeleteAccountRequest,
    EmailCodeRequest,
    MessageResponse,
    RefreshRequest,
    SessionResponse,
    VerifyEmailRequest,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.delete("/account", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(
    payload: DeleteAccountRequest,
    request: Request,
    user: CurrentUser,
    deletion: AccountDeletionService,
) -> Response:
    """Permanently delete only the account validated by the bearer token."""
    from app.api.v1.routes.planning import jobs

    queue = jobs(request)

    async def purge(workspaces: list[str]):
        await queue.delete_account(str(user.id), workspaces)

    await deletion.delete(user.id, purge)
    return Response(status_code=204)


@router.post("/request-code", response_model=MessageResponse, status_code=status.HTTP_202_ACCEPTED)
async def request_code(
    payload: EmailCodeRequest,
    auth: AuthService,
    development: DevelopmentAuthService,
) -> MessageResponse:
    """Send a sign-in code, creating an account if this email is new."""
    if development is not None and development.handles(str(payload.email)):
        development.require_available()
        return MessageResponse(
            message="Development test sign-in is ready. Use code 123456.", test_mode=True
        )
    await auth.request(
        "POST",
        "otp",
        operation="request-code",
        body={"email": str(payload.email), "create_user": True},
    )
    return MessageResponse(
        message="If sign-in is available, check your email for a one-time sign-in code."
    )


@router.post("/verify-email", response_model=SessionResponse)
async def verify_email(
    payload: VerifyEmailRequest,
    auth: AuthService,
    development: DevelopmentAuthService,
):
    """Verify an email OTP for both new and returning users."""
    if development is not None and development.handles(str(payload.email)):
        return await development.sign_in(str(payload.email), payload.token.get_secret_value())
    return await auth.request(
        "POST",
        "verify",
        operation="verify",
        body={
            "type": "email",
            "email": str(payload.email),
            "token": payload.token.get_secret_value(),
        },
    )


@router.post("/refresh", response_model=SessionResponse)
async def refresh(payload: RefreshRequest, auth: AuthService):
    return await auth.request(
        "POST",
        "token",
        operation="refresh",
        params={"grant_type": "refresh_token"},
        body={"refresh_token": payload.refresh_token.get_secret_value()},
    )


@router.get("/me", response_model=AuthUser)
async def me(token: AccessToken, auth: AuthService):
    """Validate the token with Supabase; never trust an unverified JWT payload."""
    return await auth.request("GET", "user", operation="user", token=token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(token: AccessToken, auth: AuthService) -> Response:
    """Revoke the current session's refresh token."""
    await auth.request("POST", "logout", operation="logout", token=token, params={"scope": "local"})
    return Response(status_code=204)
