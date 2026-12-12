"""Validated account setup input and database response contracts."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

Profession = Literal[
    "Freelancer",
    "Designer",
    "Developer",
    "Founder",
    "Agency",
    "Marketer",
    "Product manager",
    "Project manager",
    "Consultant",
    "Creator",
    "Student",
    "Other",
]


class SetupPatch(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=1, max_length=80)
    dob: date | None = None
    role: Profession | None = None
    workspace: str | None = Field(default=None, min_length=1, max_length=80)

    @field_validator("name", "dob", "role", "workspace", mode="before")
    @classmethod
    def reject_explicit_null(cls, value):
        if value is None:
            raise ValueError("Setup fields cannot be null")
        return value

    @field_validator("dob")
    @classmethod
    def birthday_not_future(cls, value: date | None) -> date | None:
        if value is not None and value > date.today():
            raise ValueError("Date of birth cannot be in the future")
        return value


class SetupComplete(SetupPatch):
    name: str = Field(min_length=1, max_length=80)
    dob: date
    role: Profession
    workspace: str = Field(min_length=1, max_length=80)


class ProfileRecord(BaseModel):
    id: UUID
    display_name: str
    date_of_birth: date | None
    professional_role: str | None
    workspace_name: str | None
    onboarding_completed_at: datetime | None
    updated_at: datetime


class SetupResponse(BaseModel):
    user_id: UUID
    name: str
    dob: date | None
    role: str | None
    workspace: str | None
    completed_at: datetime | None
    updated_at: datetime
