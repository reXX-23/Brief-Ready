from typing import Any
from uuid import UUID

import httpx
from fastapi import HTTPException
from pydantic import ValidationError

from app.schemas.setup import ProfileRecord

COLUMNS = (
    "id,display_name,date_of_birth,professional_role,workspace_name,"
    "onboarding_completed_at,updated_at"
)


class ProfileRepository:
    """Use the public key and user JWT so PostgreSQL RLS always applies."""

    def __init__(self, client: httpx.AsyncClient):
        self.client = client

    async def get(self, user_id: UUID) -> ProfileRecord:
        return await self._request("GET", user_id)

    async def update(self, user_id: UUID, values: dict[str, Any]) -> ProfileRecord:
        return await self._request("PATCH", user_id, values)

    async def _request(
        self,
        method: str,
        user_id: UUID,
        values: dict[str, Any] | None = None,
    ) -> ProfileRecord:
        try:
            response = await self.client.request(
                method,
                "profiles",
                params={"id": f"eq.{user_id}", "select": COLUMNS},
                json=values,
                headers={"Prefer": "return=representation"},
            )
        except httpx.RequestError:
            raise HTTPException(503, "Account setup storage is unavailable") from None
        if not response.is_success:
            try:
                code = response.json().get("code")
            except (ValueError, AttributeError):
                code = None
            if code in {"42703", "42P01", "PGRST204", "PGRST205"}:
                raise HTTPException(
                    503,
                    detail={
                        "code": "setup_schema_missing",
                        "message": "Apply the profile setup database migration",
                    },
                )
            if response.status_code == 401:
                raise HTTPException(401, "Invalid or expired session")
            if response.status_code == 403:
                raise HTTPException(403, "Account setup access is denied")
            if response.status_code in (400, 409, 422):
                raise HTTPException(422, "Some setup fields are invalid")
            raise HTTPException(503, "Account setup storage is unavailable")
        try:
            rows = response.json()
            if not isinstance(rows, list):
                raise ValueError
            if not rows:
                raise HTTPException(404, "Account profile was not found")
            if len(rows) != 1:
                raise ValueError
            profile = ProfileRecord.model_validate(rows[0])
            if profile.id != user_id:
                raise ValueError
            return profile
        except (ValueError, ValidationError):
            raise HTTPException(502, "Invalid response from account setup storage") from None
