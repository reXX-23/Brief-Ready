import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import HTTPException

from app.repositories.workspaces import WorkspaceRepository
from app.schemas.invitation import AcceptInvitation, CreateInvitation

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
PUBLIC_COLUMNS = (
    "id,workspace_id,brief_id,scope,role,email,method,created_at,expires_at,accepted_at,revoked_at"
)


def secret_hash(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def brief_invitation_blocked_reason(document: dict) -> str | None:
    planning = document.get("planning")
    if isinstance(planning, dict) and not planning.get("approvedAt"):
        return "Approve this brief before inviting people."
    return None


class InvitationService:
    def __init__(self, repository: WorkspaceRepository, app_url: str):
        self.repository = repository
        self.app_url = app_url.rstrip("/")

    async def create(self, payload: CreateInvitation):
        if (
            await self.repository.request(
                "POST",
                "rpc/workspace_can_invite",
                body={
                    "p_workspace": str(payload.workspaceId),
                    "p_role": payload.role,
                },
            )
            is not True
        ):
            raise HTTPException(403, "Only workspace owners and permitted admins can invite")
        if payload.briefId:
            briefs = await self.repository.request(
                "GET",
                "briefs",
                params={
                    "id": f"eq.{payload.briefId}",
                    "workspace_id": f"eq.{payload.workspaceId}",
                    "select": "document",
                },
            )
            if not briefs:
                raise HTTPException(404, "Brief not found")
            reason = brief_invitation_blocked_reason(briefs[0]["document"])
            if reason:
                raise HTTPException(403, reason)
        token = secrets.token_urlsafe(32)
        code = (
            "".join(secrets.choice(ALPHABET) for _ in range(16))
            if payload.method == "code"
            else None
        )
        expires = (datetime.now(timezone.utc) + timedelta(hours=payload.expiresInHours)).isoformat()
        item = await self.repository.request(
            "POST",
            "rpc/create_invitation",
            body={
                "p_workspace": str(payload.workspaceId),
                "p_brief": str(payload.briefId) if payload.briefId else None,
                "p_scope": payload.scope,
                "p_role": payload.role,
                "p_email": None,
                "p_method": payload.method,
                "p_token_hash": secret_hash(token),
                "p_code_hash": secret_hash(code) if code else None,
                "p_expires": expires,
            },
        )
        if item.get("error") == "rate_limit":
            raise HTTPException(429, "Too many invitations. Try again later")
        # Fragments keep the bearer token out of server request/access logs.
        url = f"{self.app_url}/invitations#token={token}"
        return {
            "invitation": item,
            "link": url if payload.method == "link" else None,
            "code": "-".join(code[i : i + 4] for i in range(0, 16, 4)) if code else None,
        }

    async def list(self, workspace_id: UUID):
        if (
            await self.repository.request(
                "POST",
                "rpc/workspace_can_invite",
                body={
                    "p_workspace": str(workspace_id),
                },
            )
            is not True
        ):
            raise HTTPException(403, "Workspace access is denied")
        return await self.repository.request(
            "GET",
            "invitations",
            params={
                "select": PUBLIC_COLUMNS,
                "workspace_id": f"eq.{workspace_id}",
                "order": "created_at.desc",
                "limit": "100",
            },
        )

    async def revoke(self, invitation_id: UUID):
        await self.repository.request(
            "POST", "rpc/revoke_invitation", body={"p_id": str(invitation_id)}
        )

    async def accept(self, payload: AcceptInvitation):
        value = payload.secret.get_secret_value().strip()
        if payload.method == "code":
            value = value.replace("-", "").replace(" ", "").upper()
        result = await self.repository.request(
            "POST",
            "rpc/accept_invitation",
            body={
                "p_hash": secret_hash(value),
                "p_code": payload.method == "code",
            },
        )
        if result.get("error") == "rate_limit":
            raise HTTPException(429, "Too many attempts. Wait 15 minutes before trying again")
        if result.get("error"):
            raise HTTPException(400, "Invitation is invalid, expired, revoked, or already used")
        return result
