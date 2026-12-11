from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, SecretStr, model_validator


class CreateInvitation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    workspaceId: UUID
    briefId: UUID | None = None
    scope: Literal["workspace", "brief"]
    role: Literal["admin", "editor", "viewer"] = "viewer"
    method: Literal["link", "code"] = "link"
    expiresInHours: int = Field(default=24, ge=1, le=168)

    @model_validator(mode="after")
    def valid_scope(self):
        if (self.scope == "brief") != (self.briefId is not None):
            raise ValueError(
                "Brief invitations require a brief ID; workspace invitations must omit it"
            )
        if self.scope == "brief" and self.role == "admin":
            raise ValueError("Brief invitations support editor or viewer access")
        return self


class AcceptInvitation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    secret: SecretStr = Field(min_length=12, max_length=128)
    method: Literal["link", "code"] = "link"


class LeaveBrief(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scope: Literal["brief", "workspace"] = "brief"
