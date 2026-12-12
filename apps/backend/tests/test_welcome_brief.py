"""Validate the seeded guide against the same document contract as user briefs."""

import json
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from app.schemas.workspace import BriefDocument


def test_welcome_guide_is_a_complete_editable_brief():
    migration = (
        Path(__file__).parents[1] / "supabase/migrations/202612130001_workspace_welcome_brief.sql"
    )
    guide = json.loads(migration.read_text(encoding="utf-8").split("$welcome$")[1])
    document = BriefDocument.model_validate(
        {**guide, "id": str(uuid4()), "createdAt": datetime.now(timezone.utc).isoformat()}
    )
    questions = document.questions or []
    ids = {question.id for question in questions}
    assert set(document.answers) == ids
    assert set(document.sections) == {question.section for question in questions}
    assert all(document.answers[question.id].strip() for question in questions)
    assert all(len(question.label) <= 200 for question in questions)
    assert all(len(answer) <= 4000 for answer in document.answers.values())
    assert document.planning is None  # Opens the normal, editable brief view.
    assert {"goal", "deliverables"} <= ids  # Readable scope cards on first open.
