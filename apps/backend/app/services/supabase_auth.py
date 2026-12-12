"""Stateless Supabase Auth adapter using the public Auth HTTP API.

Only the public project key is needed. User tokens are passed per request;
no service role key, database password, or shared mutable user session is used.
"""

from typing import Any

import httpx
from fastapi import HTTPException


class SupabaseAuth:
    def __init__(self, client: httpx.AsyncClient):
        self.client = client

    async def get_authorization_details(self, authorization_id: str, token: str) -> Any:
        """REST equivalent of auth.oauth.getAuthorizationDetails."""
        return await self.request(
            "GET", f"oauth/authorizations/{authorization_id}", operation="oauth", token=token
        )

    async def approve_authorization(self, authorization_id: str, token: str) -> Any:
        """REST equivalent of auth.oauth.approveAuthorization."""
        return await self.request(
            "POST",
            f"oauth/authorizations/{authorization_id}/consent",
            operation="oauth",
            token=token,
            body={"action": "approve"},
        )

    async def deny_authorization(self, authorization_id: str, token: str) -> Any:
        """REST equivalent of auth.oauth.denyAuthorization."""
        return await self.request(
            "POST",
            f"oauth/authorizations/{authorization_id}/consent",
            operation="oauth",
            token=token,
            body={"action": "deny"},
        )

    async def request(
        self,
        method: str,
        path: str,
        *,
        operation: str,
        body: dict[str, Any] | None = None,
        token: str | None = None,
        params: dict[str, str] | None = None,
    ) -> Any:
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        try:
            response = await self.client.request(
                method, path, json=body, headers=headers, params=params
            )
        except httpx.RequestError:
            raise HTTPException(503, "Authentication service is unavailable") from None

        if not response.is_success:
            # Never expose provider response bodies, tokens, keys, or credentials.
            if response.status_code == 429:
                try:
                    code = response.json().get("error_code")
                except (ValueError, AttributeError):
                    code = None
                email_limit = code == "over_email_send_rate_limit"
                retry_header = response.headers.get("Retry-After", "60")
                retry_after = int(retry_header) if retry_header.isdigit() else 60
                retry_after = max(1, min(retry_after, 3600))
                raise HTTPException(
                    429,
                    detail={
                        "code": "email_rate_limit" if email_limit else "too_many_requests",
                        "message": "Email delivery is temporarily limited. Please try again later."
                        if email_limit
                        else "Too many attempts. Please wait before trying again.",
                        "retry_after": retry_after,
                    },
                    headers={"Retry-After": str(retry_after)},
                )
            if response.status_code >= 500:
                raise HTTPException(503, "Authentication service is unavailable")
            if operation == "oauth" and response.status_code == 401:
                raise HTTPException(
                    401, "Please sign in again", headers={"WWW-Authenticate": "Bearer"}
                )
            if operation in {"refresh", "user", "logout"}:
                raise HTTPException(
                    401,
                    "Invalid or expired session",
                    headers={"WWW-Authenticate": "Bearer"},
                )
            raise HTTPException(400, "Authentication request could not be completed")

        if not response.content:
            return None
        try:
            return response.json()
        except ValueError:
            raise HTTPException(502, "Invalid response from authentication service") from None
