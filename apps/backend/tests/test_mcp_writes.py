"""MCP write contracts against the shared user-scoped mock database.

The mock checks API orchestration. Deployed SQL locking/RLS needs the opt-in live test.
"""

from copy import deepcopy
from uuid import uuid4

import pytest
from test_workspaces import BASE, EDITOR, WORKSPACE, attachment, brief, question
from test_workspaces import workspace_client as workspace_client


def draft(**overrides):
    return {
        "workspace_id": WORKSPACE,
        "idempotency_key": "approved-shopping-app",
        "title": "Handmade shopping app",
        "request": "A shopping app for handmade clothes",
        "category": "App",
        "sections": ["Project", "Features", "Questions"],
        "details": [
            {
                "id": "cart",
                "section": "Features",
                "label": "Shopping cart",
                "notes": "Keep items across sessions",
                "priority": "Should-have",
                "links": ["https://example.com/cart"],
            },
            {"id": "launch", "section": "Questions", "label": "Launch date?", "notes": "TBD"},
        ],
        **overrides,
    }


def create(client, **overrides):
    response = client.post("/api/v1/mcp/briefs", json=draft(**overrides))
    assert response.status_code == 200, response.text
    return response.json()


def patch(client, saved, changes, **extra):
    return client.patch(
        f"/api/v1/mcp/briefs/{saved['brief_id']}",
        json={
            "expected_version": saved["version"],
            "details": [{"detail_id": "cart", "changes": changes}],
            **extra,
        },
    )


def test_rules_and_workspace_creation_permissions(workspace_client):
    client, _ = workspace_client
    rules = client.get("/api/v1/mcp/brief-rules")
    assert rules.status_code == 200
    assert rules.json()["priorities"] == ["Must-have", "Should-have", "Later"]
    assert "notes" in rules.json()["detail_fields"]
    assert rules.headers["cache-control"] == "no-store"
    for token, allowed in [("owner", True), ("editor", True), ("viewer", False)]:
        result = client.get(
            "/api/v1/mcp/workspaces", headers={"Authorization": f"Bearer {token}-token"}
        )
        assert result.json()["workspaces"] == [
            {"workspace_id": WORKSPACE, "name": "My Studio", "can_create": allowed}
        ]


def test_creation_is_editor_document_with_links_and_version(workspace_client):
    client, state = workspace_client
    saved = create(client)
    document = saved["document"]
    assert saved["version"] == document["version"] == 1
    assert document["answers"]["cart"] == "Keep items across sessions"
    assert document["questions"][0]["priority"] == "Should-have"
    assert "notes" not in document["questions"][0]
    assert (
        saved["editor_url"]
        == f"http://localhost:3000/dashboard/briefs/{saved['brief_id']}?workspace={WORKSPACE}"
    )
    assert "/preview?workspace=" in saved["preview_url"]
    assert (
        client.get(f"/api/v1/workspaces/{WORKSPACE}").json()["briefs"][0]["id"] == saved["brief_id"]
    )
    assert len(state["versions"]) == 1
    assert state["uploads"] == 0


def test_retries_do_not_duplicate_or_overwrite_later_changes(workspace_client):
    client, state = workspace_client
    saved = create(client)
    updated = patch(client, saved, {"priority": "Must-have"})
    assert updated.status_code == 200
    retry = create(client)
    assert retry["brief_id"] == saved["brief_id"]
    assert retry["version"] == 2
    assert retry["document"]["questions"][0]["priority"] == "Must-have"
    assert len(state["briefs"]) == 1 and len(state["versions"]) == 2
    mismatch = client.post("/api/v1/mcp/briefs", json=draft(title="Different content"))
    assert mismatch.status_code == 409
    assert "Idempotency" in mismatch.json()["detail"]
    del state["briefs"][saved["brief_id"]]
    assert client.post("/api/v1/mcp/briefs", json=draft()).status_code == 410
    assert not state["briefs"]


def test_targeted_edit_preserves_notes_links_other_rows_and_attachments(workspace_client):
    client, state = workspace_client
    saved = create(client)
    identifier = saved["brief_id"]
    file = attachment(storagePath=f"{WORKSPACE}/{identifier}/file.png", dataUrl="")
    state["briefs"][identifier]["document"]["questions"][0]["attachments"] = [file]
    state["briefs"][identifier]["document"]["planning"] = {
        "undoSnapshot": {"questions": [{"attachments": [deepcopy(file)]}]},
    }
    before = deepcopy(state["briefs"][identifier]["document"])
    changed = patch(client, saved, {"priority": "Must-have", "milestone": "Phase 1"})
    assert changed.status_code == 200, changed.text
    after = state["briefs"][identifier]["document"]
    assert changed.json()["version"] == 2
    assert after["answers"] == before["answers"]
    assert after["questions"][1] == before["questions"][1]
    assert after["questions"][0]["attachments"] == before["questions"][0]["attachments"]
    assert after["questions"][0]["links"] == before["questions"][0]["links"]
    assert after["questions"][0]["milestone"] == "Phase 1"
    assert after["planning"] == before["planning"]
    assert "storagePath" not in changed.text and "dataUrl" not in changed.text
    # Regular reads use the same redaction for nested planning snapshots.
    read = client.get(f"/api/v1/mcp/briefs/{identifier}")
    assert read.status_code == 200
    assert "storagePath" not in read.text
    assert state["uploads"] == 0
    assert not any("/storage/" in str(call.url) for call in state["calls"])


def test_stale_and_racing_updates_are_rejected(workspace_client):
    client, state = workspace_client
    saved = create(client)
    assert patch(client, saved, {"priority": "Must-have"}).status_code == 200
    assert patch(client, saved, {"notes": "Outdated"}).status_code == 409
    fresh = {**saved, "version": 2}
    state["fail"] = "save"  # Database reports another write between read and save.
    assert patch(client, fresh, {"notes": "Racing"}).status_code == 409
    assert (
        state["briefs"][saved["brief_id"]]["document"]["answers"]["cart"]
        == "Keep items across sessions"
    )


@pytest.mark.parametrize("token", ["viewer", "other"])
def test_viewers_and_unrelated_users_cannot_write(workspace_client, token):
    client, state = workspace_client
    saved = create(client)
    headers = {"Authorization": f"Bearer {token}-token"}
    assert client.post("/api/v1/mcp/briefs", json=draft(), headers=headers).status_code == 403
    assert (
        client.patch(
            f"/api/v1/mcp/briefs/{saved['brief_id']}",
            json={"expected_version": 1, "title": "Hijacked"},
            headers=headers,
        ).status_code
        == 403
    )
    assert len(state["versions"]) == 1


def test_guest_editor_and_revocation(workspace_client):
    client, state = workspace_client
    saved = create(client)
    identifier = saved["brief_id"]
    state["memberships"][WORKSPACE].pop(EDITOR)
    state["brief_guests"][(identifier, EDITOR)] = "editor"
    client.headers["Authorization"] = "Bearer editor-token"
    assert patch(client, saved, {"milestone": "Phase 1"}).status_code == 200
    state["brief_guests"].clear()
    assert patch(client, {**saved, "version": 2}, {"milestone": "Phase 2"}).status_code == 403
    assert client.post("/api/v1/mcp/briefs", json=draft()).status_code == 403


@pytest.mark.parametrize(
    "changes",
    [
        {"status": "done"},
        {"priority": "Urgent"},
        {"links": ["javascript:alert(1)"]},
        {"attachments": []},
        {"section": " "},
        {"notes": None},
        {},
    ],
)
def test_invalid_or_unsupported_row_changes_are_rejected(workspace_client, changes):
    client, state = workspace_client
    saved = create(client)
    assert patch(client, saved, changes).status_code == 422
    assert len(state["versions"]) == 1


def test_unknown_ids_duplicate_targets_and_clear_properties(workspace_client):
    client, _ = workspace_client
    saved = create(client)
    path = f"/api/v1/mcp/briefs/{saved['brief_id']}"
    assert (
        client.patch(
            path,
            json={
                "expected_version": 1,
                "details": [{"detail_id": "missing", "changes": {"notes": "x"}}],
            },
        ).status_code
        == 422
    )
    assert (
        client.patch(
            path,
            json={
                "expected_version": 1,
                "details": [{"detail_id": "cart", "changes": {"notes": "x"}}] * 2,
            },
        ).status_code
        == 422
    )
    cleared = patch(client, saved, {"priority": None, "links": []})
    assert cleared.status_code == 200
    row = cleared.json()["document"]["questions"][0]
    assert "priority" not in row and row["links"] == []


@pytest.mark.parametrize(
    "extra",
    [
        {"details": [{"id": "same", "label": "A", "section": "Features"}] * 2},
        {"title": " "},
        {"members": ["admin"]},
        {"details": [{"id": "file", "label": "File", "section": "Features", "attachments": []}]},
    ],
)
def test_invalid_creation_is_rejected_without_saving(workspace_client, extra):
    client, state = workspace_client
    assert client.post("/api/v1/mcp/briefs", json=draft(**extra)).status_code == 422
    assert not state["briefs"]


def test_plan_rows_and_legacy_default_rows_remain_editable(workspace_client):
    client, state = workspace_client
    document = brief(
        questions=[question(id="plan-feature-cart", section="Features", label="Cart")],
        answers={"plan-feature-cart": "Before"},
        planning={
            "status": "ready",
            "plan": {
                "name": "Original",
                "summary": "Summary",
                "features": [{"id": "cart", "name": "Cart", "purpose": "Before", "selected": True}],
                "pages": [],
                "questions": [],
            },
        },
    )
    saved = client.post(f"{BASE}/briefs", json=document).json()
    response = client.patch(
        f"/api/v1/mcp/briefs/{saved['id']}",
        json={
            "expected_version": 1,
            "title": "New name",
            "details": [
                {
                    "detail_id": "plan-feature-cart",
                    "changes": {"label": "Shopping cart", "notes": "After"},
                }
            ],
        },
    )
    assert response.status_code == 200
    plan = response.json()["document"]["planning"]["plan"]
    assert plan["name"] == "New name"
    assert plan["features"][0]["name"] == "Shopping cart"
    assert plan["features"][0]["purpose"] == "After"
    legacy = brief()
    client.post(f"{BASE}/briefs", json=legacy)
    response = client.patch(
        f"/api/v1/mcp/briefs/{legacy['id']}",
        json={
            "expected_version": 1,
            "details": [{"detail_id": "goal", "changes": {"notes": "A measurable goal"}}],
        },
    )
    assert response.status_code == 200
    assert len(response.json()["document"]["questions"]) == 8


def test_mcp_writes_require_authentication_and_current_version(workspace_client):
    client, _ = workspace_client
    saved = create(client)
    for payload in [
        {"title": "Missing version"},
        {"expected_version": True, "title": "Bad version"},
        {"expected_version": 1},
    ]:
        assert (
            client.patch(f"/api/v1/mcp/briefs/{saved['brief_id']}", json=payload).status_code == 422
        )
    client.headers.pop("Authorization")
    assert client.post("/api/v1/mcp/briefs", json=draft()).status_code == 401
    assert client.get("/api/v1/mcp/brief-rules").status_code == 401
    assert client.get("/api/v1/mcp/workspaces").status_code == 401
    assert (
        client.patch(
            f"/api/v1/mcp/briefs/{uuid4()}", json={"expected_version": 1, "title": "Denied"}
        ).status_code
        == 401
    )
