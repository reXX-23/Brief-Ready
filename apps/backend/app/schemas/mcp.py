from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.schemas.workspace import BriefDocument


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
