from datetime import datetime, timezone
from uuid import UUID

from app.repositories.profiles import ProfileRepository
from app.schemas.setup import ProfileRecord, SetupComplete, SetupPatch, SetupResponse

FIELD_COLUMNS = {
    "name": "display_name",
    "dob": "date_of_birth",
    "role": "professional_role",
    "workspace": "workspace_name",
}


def setup_response(profile: ProfileRecord) -> SetupResponse:
    return SetupResponse(
        user_id=profile.id,
        name=profile.display_name,
        dob=profile.date_of_birth,
        role=profile.professional_role,
        workspace=profile.workspace_name,
        completed_at=profile.onboarding_completed_at,
        updated_at=profile.updated_at,
    )


class SetupService:
    def __init__(self, repository: ProfileRepository):
        self.repository = repository

    async def get(self, user_id: UUID) -> SetupResponse:
        return setup_response(await self.repository.get(user_id))

    async def save(self, user_id: UUID, payload: SetupPatch) -> SetupResponse:
        values = {
            FIELD_COLUMNS[key]: value
            for key, value in payload.model_dump(exclude_unset=True, mode="json").items()
        }
        if not values:
            return await self.get(user_id)
        return setup_response(await self.repository.update(user_id, values))

    async def complete(self, user_id: UUID, payload: SetupComplete) -> SetupResponse:
        existing = await self.repository.get(user_id)
        values = {
            FIELD_COLUMNS[key]: value for key, value in payload.model_dump(mode="json").items()
        }
        # Repeated completion requests keep the original completion time.
        completed_at = existing.onboarding_completed_at or datetime.now(timezone.utc)
        values["onboarding_completed_at"] = completed_at.isoformat()
        return setup_response(await self.repository.update(user_id, values))
