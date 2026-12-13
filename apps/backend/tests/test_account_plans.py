from uuid import uuid4

from test_workspaces import BASE, attachment, brief, question
from test_workspaces import workspace_client as workspace_client


def test_free_accounts_cannot_upgrade_themselves_or_use_locked_features(workspace_client):
    client, state = workspace_client
    state["plan"] = "free"
    account = client.get("/api/v1/plans").json()
    assert account["plan"] == "free" and account["promptLimit"] == 2
    assert not account["files"] and account["preview"] and not account["export"]
    assert account["briefImages"]
    assert client.post("/api/v1/plans/features/briefImages").status_code == 200
    assert client.post("/api/v1/plans/features/preview").status_code == 200
    for feature in ("files", "export", "templates"):
        response = client.post(f"/api/v1/plans/features/{feature}")
        assert response.status_code == 402
        assert response.json()["detail"]["code"] == "plan_required"
    assert client.post("/api/v1/plans/features/unknown").status_code == 422
    assert client.put("/api/v1/plans", json={"plan": "premium"}).status_code == 405
    assert client.post("/api/v1/plans/intro").json()["introSeen"] is True


def test_free_audio_uploads_and_sources_are_rejected_before_storage(workspace_client):
    client, state = workspace_client
    state["plan"] = "free"
    response = client.post(
        f"{BASE}/briefs",
        json=brief(
            questions=[
                question(
                    attachments=[
                        attachment(
                            kind="audio",
                            mimeType="audio/mpeg",
                            dataUrl="data:audio/mpeg;base64,YXVkaW8=",
                        )
                    ]
                )
            ]
        ),
    )
    assert response.status_code == 402
    assert response.json()["detail"]["feature"] == "files"
    assert state["uploads"] == 0 and state["briefs"] == {}
    response = client.post(
        f"{BASE}/sources", json={"id": str(uuid4()), "name": "file.txt", "text": "Private source"}
    )
    assert response.status_code == 402


def test_free_preserves_existing_audio_without_signing_or_leaking_urls(workspace_client):
    client, state = workspace_client
    created = client.post(
        f"{BASE}/briefs",
        json=brief(
            questions=[
                question(
                    attachments=[
                        attachment(
                            kind="audio",
                            mimeType="audio/mpeg",
                            dataUrl="data:audio/mpeg;base64,YXVkaW8=",
                        )
                    ]
                )
            ]
        ),
    ).json()
    state["plan"] = "free"
    state["calls"].clear()
    snapshot = client.get(BASE).json()["briefs"][0]
    assert snapshot["questions"][0]["attachments"][0]["dataUrl"] == ""
    assert not any("/object/sign/" in call.url.path for call in state["calls"])
    snapshot["title"] = "A safe text edit"
    updated = client.put(
        f"{BASE}/briefs/{created['id']}", json={"document": snapshot, "expectedVersion": 1}
    )
    assert updated.status_code == 200
    assert updated.json()["questions"][0]["attachments"][0]["storagePath"]
    assert state["uploads"] == 1


def test_free_brief_images_upload_reload_and_remove_without_ai_prompts(workspace_client):
    client, state = workspace_client
    state["plan"] = "free"
    created = client.post(
        f"{BASE}/briefs", json=brief(questions=[question(attachments=[attachment()])])
    )
    assert created.status_code == 201, created.json()
    saved = created.json()
    image = saved["questions"][0]["attachments"][0]
    assert "/images/" in image["storagePath"]
    assert image["dataUrl"].startswith("https://")
    reloaded = client.get(BASE).json()["briefs"][0]
    assert reloaded["questions"][0]["attachments"][0]["dataUrl"].startswith("https://")
    reloaded["questions"][0]["attachments"] = []
    removed = client.put(
        f"{BASE}/briefs/{saved['id']}",
        json={"document": reloaded, "expectedVersion": saved["version"]},
    )
    assert removed.status_code == 200
    assert removed.json()["questions"][0]["attachments"] == []
    assert state["prompts_used"] == 0


def test_free_mixed_image_and_audio_upload_is_rejected_before_any_upload(workspace_client):
    client, state = workspace_client
    state["plan"] = "free"
    audio = attachment(
        id="audio", kind="audio", mimeType="audio/mpeg", dataUrl="data:audio/mpeg;base64,YXVkaW8="
    )
    response = client.post(
        f"{BASE}/briefs", json=brief(questions=[question(attachments=[attachment(), audio])])
    )
    assert response.status_code == 402
    assert state["uploads"] == 0


def test_free_bonus_is_a_one_time_claim_after_exhaustion(workspace_client):
    client, state = workspace_client
    state["plan"] = "free"
    assert client.post("/api/v1/plans/bonus").json()["promptLimit"] == 2
    state["prompts_used"] = 2
    assert client.post("/api/v1/plans/bonus").json()["promptsRemaining"] == 2
    assert client.post("/api/v1/plans/bonus").json()["promptLimit"] == 4


def test_free_manual_briefs_are_unlimited_and_only_one_template_is_unlocked(workspace_client):
    client, state = workspace_client
    state["plan"] = "free"
    for _ in range(5):
        assert client.post(f"{BASE}/briefs", json=brief(questions=[])).status_code == 201
    assert (
        client.post(f"{BASE}/briefs", json=brief(templateName="Fashion shopping app")).status_code
        == 201
    )
    response = client.post(f"{BASE}/briefs", json=brief(templateName="Another template"))
    assert response.status_code == 402
    assert response.json()["detail"]["feature"] == "templates"
