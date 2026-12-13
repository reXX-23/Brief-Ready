from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.workspace import BriefDocument, BriefPill


class BriefSummary(BaseModel):
    brief_id: UUID
    workspace_id: UUID
    title: str
    category: str
    version: int
    created_at: datetime
    updated_at: datetime


class BriefList(BaseModel):
    briefs: list[BriefSummary]
    next_offset: int | None


class BriefRead(BaseModel):
    brief_id: UUID
    workspace_id: UUID
    version: int
    document: BriefDocument
    can_edit: bool | None = None


class DetailChanges(BaseModel):
    """Only these fields are writable; omitted properties remain unchanged."""

    model_config = ConfigDict(extra="forbid")
    label: str | None = Field(default=None, min_length=1, max_length=300)
    section: str | None = Field(default=None, min_length=1, max_length=80)
    notes: str | None = Field(default=None, max_length=100_000)
    hint: str | None = Field(default=None, max_length=20_000)
    status: Literal["confirmed", "unclear", "missing", "draft", "in-progress", "ready"] | None = None
    priority: Literal["Must-have", "Should-have", "Later"] | None = None
    milestone: str | None = Field(default=None, max_length=80)
    tone: Literal["neutral", "green", "blue", "amber", "purple"] | None = None
    pillLabel: str | None = Field(default=None, max_length=40)
    statusLabel: str | None = Field(default=None, max_length=40)
    priorityLabel: str | None = Field(default=None, max_length=40)
    pills: list[BriefPill] | None = Field(default=None, max_length=20)
    hiddenPills: list[Literal["category", "priority", "status"]] | None = Field(
        default=None, max_length=3
    )
    links: list[str] | None = Field(default=None, max_length=20)

    @model_validator(mode="after")
    def valid_changes(self):
        for name in self.model_fields_set:
            value = getattr(self, name)
            if name in {"label", "section", "notes", "hint", "links"} and value is None:
                raise ValueError(f"{name} cannot be null")
            if name in {"label", "section"} and not value.strip():
                raise ValueError(f"{name} cannot be blank")
        if "pills" in self.model_fields_set and self.pills is None:
            raise ValueError("Use [] to remove all custom pills")
        if "hiddenPills" in self.model_fields_set and self.hiddenPills is None:
            raise ValueError("Use [] to show all built-in pills")
        if len({pill.id for pill in self.pills or []}) != len(self.pills or []):
            raise ValueError("Pill IDs must be unique inside a detail")
        for link in self.links or []:
            if len(link) > 2000 or not link.startswith(("http://", "https://")):
                raise ValueError("Reference links must be HTTP or HTTPS URLs")
        return self


class NewDetail(DetailChanges):
    id: str = Field(min_length=1, max_length=160, pattern=r"^[a-zA-Z0-9_-]+$")
    label: str = Field(min_length=1, max_length=300)
    section: str = Field(min_length=1, max_length=80)
    notes: str = Field(default="", max_length=100_000)
    hint: str = Field(default="", max_length=20_000)
    links: list[str] = Field(default_factory=list, max_length=20)


class CreateBrief(BaseModel):
    model_config = ConfigDict(extra="forbid")
    workspace_id: UUID
    idempotency_key: str = Field(min_length=1, max_length=128, pattern=r"^[a-zA-Z0-9_-]+$")
    title: str = Field(min_length=1, max_length=160)
    request: str = Field(max_length=50_000)
    category: Literal["Website", "App", "Design", "Campaign"]
    sections: list[str] = Field(default_factory=list, max_length=200)
    details: list[NewDetail] = Field(default_factory=list, max_length=200)


class DetailUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    detail_id: str = Field(min_length=1, max_length=160)
    changes: DetailChanges

    @model_validator(mode="after")
    def not_empty(self):
        if not self.changes.model_fields_set:
            raise ValueError("At least one detail property must be supplied")
        return self


class UpdateBrief(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_version: int = Field(ge=1, strict=True)
    title: str | None = Field(default=None, min_length=1, max_length=160)
    request: str | None = Field(default=None, max_length=50_000)
    category: Literal["Website", "App", "Design", "Campaign"] | None = None
    details: list[DetailUpdate] = Field(default_factory=list, max_length=200)
    sections: list[str] | None = Field(default=None, max_length=200)
    add_details: list[NewDetail] = Field(default_factory=list, max_length=200)
    remove_detail_ids: list[str] = Field(default_factory=list, max_length=200)

    @model_validator(mode="after")
    def valid_update(self):
        supplied = self.model_fields_set & {"title", "request", "category"}
        if any(getattr(self, name) is None for name in supplied):
            raise ValueError("Brief properties cannot be null")
        if "sections" in self.model_fields_set and self.sections is None:
            raise ValueError("Sections cannot be null")
        if (
            not supplied
            and not self.details
            and not self.add_details
            and not self.remove_detail_ids
            and self.sections is None
        ):
            raise ValueError("At least one change is required")
        ids = (
            [detail.detail_id for detail in self.details]
            + [detail.id for detail in self.add_details]
            + self.remove_detail_ids
        )
        if len(ids) != len(set(ids)):
            raise ValueError("Each detail may be targeted only once per request")
        if any(not identifier or len(identifier) > 160 for identifier in self.remove_detail_ids):
            raise ValueError("Invalid detail ID")
        return self


class BriefWrite(BriefRead):
    editor_url: str
    preview_url: str
