from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PlanItem(StrictModel):
    id: str = Field(min_length=1, max_length=80, pattern=r"^[a-zA-Z0-9_-]+$")
    name: str = Field(min_length=1, max_length=120)
    purpose: str = Field(max_length=2000)
    selected: bool
    section: str | None = Field(default=None, min_length=1, max_length=80)


class Clarification(StrictModel):
    id: str = Field(min_length=1, max_length=80, pattern=r"^[a-zA-Z0-9_-]+$")
    question: str = Field(min_length=1, max_length=400)
    answer: str = Field(max_length=4000)
    priority: int | None = Field(default=None, ge=1, le=3)


class PlanRequirement(StrictModel):
    id: str = Field(min_length=1, max_length=80, pattern=r"^[a-zA-Z0-9_-]+$")
    label: str = Field(min_length=1, max_length=300)
    detail: str = Field(max_length=20_000)
    kind: Literal[
        "deliverable", "pages", "feature", "deadline", "content",
        "responsibility", "acceptance", "other",
    ]
    status: Literal["confirmed", "unclear", "missing"]
    quote: str = Field(max_length=50_000)
    source: Literal["request", "client_answer"]
    question: str = Field(max_length=4000)
    priority: int = Field(ge=1, le=3)


class ApplicationPlan(StrictModel):
    name: str = Field(min_length=1, max_length=120)
    summary: str = Field(max_length=4000)
    pages: list[PlanItem] = Field(max_length=30)
    features: list[PlanItem] = Field(max_length=30)
    questions: list[Clarification] = Field(max_length=10)
    assumptions: list[str] = Field(max_length=15)
    stage: Literal["clarifying", "draft"]
    requirements: list[PlanRequirement] = Field(default_factory=list, max_length=60)

    @model_validator(mode="after")
    def unique_ids(self):
        for items in (self.pages, self.features, self.questions, self.requirements):
            if len({item.id for item in items}) != len(items):
                raise ValueError("Plan item IDs must be unique")
        if any(len(item) > 1000 for item in self.assumptions):
            raise ValueError("Assumptions are too long")
        return self


class BriefEdit(StrictModel):
    action: Literal[
        "set_brief_title",
        "set_brief_request",
        "set_brief_category",
        "add_detail",
        "duplicate_detail",
        "set_detail_name",
        "set_detail_notes",
        "set_detail_section",
        "set_category_label",
        "set_status_label",
        "set_detail_tone",
        "set_detail_status",
        "remove_detail",
        "remove_all_pages",
        "rename_section",
        "rename_file",
        "add_section",
        "remove_section",
        "clear_section",
        "reorder_sections",
        "reorder_details",
        "remove_file",
        "move_file",
        "set_detail_priority",
        "set_detail_milestone",
        "set_detail_links",
    ]
    targetId: str | None = Field(max_length=160)
    value: str = Field(max_length=20_000)

    @model_validator(mode="after")
    def valid_value(self):
        limits = {
            "set_brief_title": 160,
            "set_brief_category": 80,
            "add_detail": 300,
            "duplicate_detail": 80,
            "set_detail_name": 300,
            "set_detail_section": 80,
            "set_category_label": 40,
            "set_status_label": 40,
            "rename_section": 80,
            "rename_file": 255,
            "add_section": 80,
        }
        if self.action in limits and (
            not self.value.strip() or len(self.value) > limits[self.action]
        ):
            raise ValueError("The edited name is empty or too long")
        if not self.action.startswith("set_brief_") and not self.targetId:
            raise ValueError("An exact detail, section or file ID is required")
        if self.action == "set_detail_tone" and self.value not in {
            "neutral",
            "green",
            "blue",
            "amber",
            "purple",
        }:
            raise ValueError("Unsupported pill color")
        if self.action == "set_detail_status" and self.value not in {
            "confirmed",
            "unclear",
            "missing",
            "draft",
            "in-progress",
            "ready",
        }:
            raise ValueError("Unsupported status")
        if self.action == "rename_file" and any(char in self.value for char in "/\\\r\n"):
            raise ValueError("Use a file name without a path")
        if self.action == "set_detail_priority" and self.value not in {
            "",
            "Must-have",
            "Should-have",
            "Later",
        }:
            raise ValueError("Unsupported priority")
        if self.action == "set_detail_milestone" and len(self.value) > 80:
            raise ValueError("Milestone labels must be at most 80 characters")
        return self


class PlanResult(StrictModel):
    plan: ApplicationPlan
    reply: str = Field(min_length=1, max_length=10000)
    changed: bool
    edits: list[BriefEdit] = Field(default_factory=list, max_length=400)


class PlanningRequest(StrictModel):
    operation: Literal["analyze", "revise"]
    expectedVersion: int = Field(ge=1)
    instruction: str = Field(default="", max_length=4000)
    plan: ApplicationPlan | None = None

    @model_validator(mode="after")
    def revision_needs_plan(self):
        if self.operation == "revise" and (not self.plan or not self.instruction.strip()):
            raise ValueError("A current plan and instruction are required")
        return self
