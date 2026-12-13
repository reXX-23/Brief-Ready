import json
from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

MIMES = {
    "image": {"image/png", "image/jpeg", "image/webp", "image/gif"},
    "audio": {"audio/webm", "audio/ogg", "audio/wav", "audio/x-wav", "audio/mpeg", "audio/mp4"},
    "document": {
        "application/pdf",
        "text/plain",
        "text/markdown",
        "text/csv",
        "application/json",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    },
}


class FileReference(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(min_length=1, max_length=160)
    kind: Literal["image", "audio", "document"]
    name: str = Field(min_length=1, max_length=255)
    mimeType: str = Field(max_length=100)
    dataUrl: str = Field(default="", max_length=1_500_000)
    storagePath: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def supported_type(self):
        if self.mimeType.split(";")[0].lower() not in MIMES[self.kind]:
            raise ValueError("Unsupported attachment type")
        return self


class BriefPill(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id: str = Field(min_length=1, max_length=160, pattern=r"^[a-zA-Z0-9_-]+$")
    label: str = Field(min_length=1, max_length=40)
    tone: Literal["neutral", "green", "blue", "amber", "purple"] = "neutral"


class BriefQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(min_length=1, max_length=160)
    section: str = Field(min_length=1, max_length=80)
    label: str = Field(max_length=300)
    hint: str = Field(default="", max_length=20_000)
    tone: Literal["neutral", "green", "blue", "amber", "purple"] | None = None
    status: Literal["confirmed", "unclear", "missing", "draft", "in-progress", "ready"] | None = (
        None
    )
    completed: bool | None = None
    sourceQuote: str | None = Field(default=None, max_length=50_000)
    isDeliverable: bool | None = None
    clientQuestion: str | None = Field(default=None, max_length=4000)
    evidenceSource: Literal["request", "client_answer"] | None = None
    confirmedByUser: bool | None = None
    questionPriority: int | None = Field(default=None, ge=1, le=3)
    pillLabel: str | None = Field(default=None, max_length=40)
    statusLabel: str | None = Field(default=None, max_length=40)
    priorityLabel: str | None = Field(default=None, max_length=40)
    pills: list[BriefPill] = Field(default_factory=list, max_length=20)
    hiddenPills: list[Literal["category", "priority", "status"]] = Field(
        default_factory=list, max_length=3
    )

    priority: Literal["Must-have", "Should-have", "Later"] | None = None
    milestone: str | None = Field(default=None, max_length=80)
    links: list[str] = Field(default_factory=list, max_length=20)
    attachments: list[FileReference] = Field(default_factory=list, max_length=4)

    @field_validator("pills")
    @classmethod
    def unique_pills(cls, value):
        if len({pill.id for pill in value}) != len(value):
            raise ValueError("Pill IDs must be unique inside a detail")
        return value


class BriefStatusOption(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    label: str = Field(min_length=1, max_length=40)
    status: Literal["confirmed", "unclear", "missing", "draft", "in-progress", "ready"]


class BriefColumnLabels(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    detail: str | None = Field(default=None, min_length=1, max_length=80)
    notes: str | None = Field(default=None, min_length=1, max_length=80)
    category: str | None = Field(default=None, min_length=1, max_length=80)
    status: str | None = Field(default=None, min_length=1, max_length=80)


class BriefDocument(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID
    title: str = Field(min_length=1, max_length=160)
    request: str = Field(max_length=50_000)
    originalRequest: str | None = Field(default=None, max_length=50_000)
    category: str = Field(min_length=1, max_length=80)
    createdAt: datetime
    updatedAt: datetime | None = None
    questions: list[BriefQuestion] | None = Field(default=None, max_length=200)
    sections: list[str] = Field(default_factory=list, max_length=200)
    columnLabels: BriefColumnLabels | None = None
    statusOptions: list[BriefStatusOption] | None = Field(default=None, min_length=1, max_length=50)
    answers: dict[str, str] = Field(default_factory=dict)
    templateName: str | None = Field(default=None, max_length=160)
    members: list[str] = Field(default_factory=list, max_length=20)
    planning: dict[str, Any] | None = None
    version: int | None = Field(default=None, ge=1)

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str):
        if not value.strip():
            raise ValueError("A brief title is required")
        return value.strip()

    @model_validator(mode="after")
    def bounded_content(self):
        if self.statusOptions and len(
            {option.label.casefold() for option in self.statusOptions}
        ) != len(self.statusOptions):
            raise ValueError("Status option names must be unique")
        if len(set(self.sections)) != len(self.sections) or any(
            not section.strip() or len(section) > 80 for section in self.sections
        ):
            raise ValueError("Section names must be unique and between 1 and 80 characters")
        for question in self.questions or []:
            if any(
                len(link) > 2000 or not link.startswith(("https://", "http://"))
                for link in question.links
            ):
                raise ValueError("Reference links must be HTTP or HTTPS URLs")
        ids = [question.id for question in self.questions or []]
        if len(ids) != len(set(ids)):
            raise ValueError("Question IDs must be unique inside a brief")
        if len(self.answers) > 400 or any(
            len(key) > 160 or len(value) > 100_000 for key, value in self.answers.items()
        ):
            raise ValueError("Brief answers exceed the supported limits")
        if any(not name.strip() or len(name) > 80 for name in self.members):
            raise ValueError("Display member names must be between 1 and 80 characters")
        for question in self.questions or []:
            if (
                sum(len(file.dataUrl) for file in question.attachments if not file.storagePath)
                > 2_800_000
            ):
                raise ValueError("A detail's attachments exceed the supported limit")
        if self.planning is not None:
            if len(json.dumps(self.planning)) > 250_000:
                raise ValueError("Planning data exceeds the supported limit")
        if len(self.model_dump_json(exclude_none=True).encode("utf-8")) > 20_000_000:
            raise ValueError("Brief content exceeds the supported limit")
        return self


class SaveBrief(BaseModel):
    model_config = ConfigDict(extra="forbid")
    document: BriefDocument
    expectedVersion: int = Field(ge=1)


class SourceDocument(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID
    name: str = Field(min_length=1, max_length=255)
    text: str = Field(max_length=500_000)

    @field_validator("text")
    @classmethod
    def byte_limit(cls, value: str):
        if len(value.encode("utf-8")) > 500_000:
            raise ValueError("Sources must be smaller than 500 KB")
        return value


class WorkspaceMember(BaseModel):
    userId: UUID
    role: Literal["owner", "admin", "editor", "viewer"]


class WorkspaceName(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=80)


class WorkspaceSummary(WorkspaceName):
    id: UUID


class WorkspaceSnapshot(BaseModel):
    id: UUID
    name: str
    members: list[WorkspaceMember]
    briefs: list[BriefDocument]
    sources: list[SourceDocument]
