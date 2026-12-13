"""Opt-in checks against the configured development Supabase project.

Creates two fresh example.com test users and removes their test resources in finally.
Never runs as part of the normal offline suite.
"""

import os
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

pytestmark = pytest.mark.skipif(
    os.environ.get("BRIEFREADY_RUN_WORKSPACE_LIVE_TESTS") != "1",
    reason="Requires an explicitly selected development Supabase project and applied migration",
)


def test_live_workspace_storage_and_rls():
    settings = Settings()
    assert settings.environment == "development" and settings.auth_test_mode
    assert settings.supabase_url and settings.supabase_key and settings.supabase_admin_key
    project = str(settings.supabase_url).rstrip("/")
    admin_key = settings.supabase_admin_key.get_secret_value()
    admin_headers = {"apikey": admin_key}
    if admin_key.startswith("eyJ"):
        admin_headers["Authorization"] = f"Bearer {admin_key}"
    users, paths = [], []

    with httpx.Client(base_url=project, headers=admin_headers, timeout=20) as admin:
        preflight = admin.get("/rest/v1/workspaces", params={"select": "id", "limit": "0"})
        assert preflight.status_code == 200, "Apply 202612110003_workspace_storage.sql first"
        with TestClient(create_app(settings), client=("127.0.0.1", 50000)) as client:
            try:
                sessions = []
                for _ in range(2):
                    email = f"workspace-check-{uuid4().hex}@example.com"
                    response = client.post(
                        "/api/v1/auth/verify-email", json={"email": email, "token": "123456"}
                    )
                    assert response.status_code == 200, "Development sign-in failed"
                    session = response.json()
                    users.append(session["user"]["id"])
                    sessions.append({"Authorization": f"Bearer {session['access_token']}"})
                owner, other = sessions
                free_plan = client.get("/api/v1/plans", headers=owner)
                assert free_plan.status_code == 200, "Apply 202612130002_account_plans.sql first"
                assert free_plan.json()["plan"] == "free"
                assert free_plan.json()["promptsRemaining"] == 2
                # A full Free account must still be able to edit and delete saved briefs.
                free_snapshot = client.post("/api/v1/workspaces/current", headers=owner)
                assert free_snapshot.status_code == 200
                free_base = f"/api/v1/workspaces/{free_snapshot.json()['id']}"
                free_briefs = []
                for index in range(5):
                    document = {
                        "id": str(uuid4()),
                        "title": f"Free plan check {index}",
                        "request": "Temporary verification",
                        "category": "Website",
                        "createdAt": "2026-12-11T12:00:00Z",
                        "questions": [],
                        "answers": {},
                    }
                    response = client.post(f"{free_base}/briefs", json=document, headers=owner)
                    assert response.status_code == 201, response.json()
                    free_briefs.append(response.json())
                overflow = {**document, "id": str(uuid4()), "title": "Sixth free brief"}
                rejected = client.post(f"{free_base}/briefs", json=overflow, headers=owner)
                assert rejected.status_code == 402, "Apply 202612130003_brief_limits.sql"
                assert rejected.json()["detail"]["feature"] == "briefs"
                first = free_briefs[0]
                response = client.put(
                    f"{free_base}/briefs/{first['id']}",
                    headers=owner,
                    json={
                        "document": {**first, "title": "Renamed at free limit"},
                        "expectedVersion": first["version"],
                    },
                )
                assert response.status_code == 200, response.json()
                free_briefs[0] = response.json()
                removed = free_briefs.pop()
                assert (
                    client.delete(
                        f"{free_base}/briefs/{removed['id']}?version={removed['version']}",
                        headers=owner,
                    ).status_code
                    == 204
                )
                response = client.post(f"{free_base}/briefs", json=overflow, headers=owner)
                assert response.status_code == 201, "Deleting a free brief must release capacity"
                free_briefs.append(response.json())
                for document in free_briefs:
                    assert (
                        client.delete(
                            f"{free_base}/briefs/{document['id']}?version={document['version']}",
                            headers=owner,
                        ).status_code
                        == 204
                    )
                # The new image entitlement is independent of paid AI/file access.
                free_image = {
                    "id": str(uuid4()),
                    "title": "Free image upload verification",
                    "request": "Temporary test",
                    "category": "Website",
                    "createdAt": "2026-12-11T12:00:00Z",
                    "questions": [
                        {
                            "id": "image",
                            "section": "References",
                            "label": "Reference image",
                            "hint": "",
                            "attachments": [
                                {
                                    "id": "free-image",
                                    "kind": "image",
                                    "name": "reference.png",
                                    "mimeType": "image/png",
                                    "dataUrl": (
                                        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB"
                                        "CAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZfoAAAAASUVORK5CYII="
                                    ),
                                }
                            ],
                        }
                    ],
                    "answers": {},
                }
                response = client.post(f"{free_base}/briefs", json=free_image, headers=owner)
                assert response.status_code == 201, (
                    "Apply 202612140001_free_brief_images.sql before running live image checks"
                )
                saved_image = response.json()
                reference = saved_image["questions"][0]["attachments"][0]
                paths.append(reference["storagePath"])
                assert "/images/" in reference["storagePath"]
                assert httpx.get(reference["dataUrl"], timeout=20).status_code == 200
                reloaded_image = next(
                    item
                    for item in client.get(free_base, headers=owner).json()["briefs"]
                    if item["id"] == saved_image["id"]
                )
                assert reloaded_image["questions"][0]["attachments"][0]["dataUrl"]
                assert client.get("/api/v1/plans", headers=owner).json()["files"] is False
                assert (
                    client.delete(
                        f"{free_base}/briefs/{saved_image['id']}?version={saved_image['version']}",
                        headers=owner,
                    ).status_code
                    == 204
                )
                # This scenario tests file-enabled storage; grant only its fresh test owner.
                assert admin.patch(
                    "/rest/v1/account_plans",
                    params={"user_id": f"eq.{users[0]}"},
                    json={"plan": "premium"},
                ).is_success
                snapshot = client.post("/api/v1/workspaces/current", headers=owner)
                assert snapshot.status_code == 200, "Workspace bootstrap failed"
                workspace = snapshot.json()["id"]
                base = f"/api/v1/workspaces/{workspace}"
                welcome = snapshot.json()["briefs"]
                assert len(welcome) == 1 and welcome[0]["title"] == "Welcome to BriefReady", (
                    "Apply 202612130001_workspace_welcome_brief.sql first"
                )
                guide = welcome[0]
                assert (
                    client.post("/api/v1/workspaces/current", headers=owner).json()["id"]
                    == workspace
                )
                repeated = client.post("/api/v1/workspaces/current", headers=owner).json()
                assert [item["id"] for item in repeated["briefs"]] == [guide["id"]]
                guide_route = f"{base}/briefs/{guide['id']}"
                edited_guide = {**guide, "title": "My welcome guide"}
                result = client.put(
                    guide_route,
                    json={"document": edited_guide, "expectedVersion": guide["version"]},
                    headers=owner,
                )
                assert result.status_code == 200
                assert (
                    client.delete(
                        f"{guide_route}?version={result.json()['version']}", headers=owner
                    ).status_code
                    == 204
                )
                assert (
                    client.post("/api/v1/workspaces/current", headers=owner).json()["briefs"] == []
                )
                assert (
                    len(client.post("/api/v1/workspaces/current", headers=other).json()["briefs"])
                    == 1
                )
                # Exercise the mobile management flow against real database policies.
                management = {
                    "id": str(uuid4()),
                    "title": "Mobile lifecycle check",
                    "request": "Temporary verification",
                    "category": "Website",
                    "createdAt": "2026-12-11T12:00:00Z",
                    "questions": [],
                    "answers": {},
                }
                response = client.post(f"{base}/briefs", json=management, headers=owner)
                assert response.status_code == 201
                management = response.json()
                management_route = f"{base}/briefs/{management['id']}"

                def save_management(**changes):
                    nonlocal management
                    response = client.put(
                        management_route,
                        headers=owner,
                        json={
                            "document": {**management, **changes},
                            "expectedVersion": management["version"],
                        },
                    )
                    assert response.status_code == 200, response.json()
                    management = response.json()
                    reloaded = next(
                        item
                        for item in client.get(base, headers=owner).json()["briefs"]
                        if item["id"] == management["id"]
                    )
                    for key, value in changes.items():
                        assert reloaded[key] == value

                save_management(title="Renamed mobile brief")
                row = {
                    "id": "mobile-detail",
                    "section": "Scope",
                    "label": "First detail",
                    "hint": "",
                }
                # Compare fields returned with backend defaults on subsequent saves.
                response = client.put(
                    management_route,
                    headers=owner,
                    json={
                        "document": {
                            **management,
                            "questions": [row],
                            "answers": {row["id"]: "Original notes"},
                        },
                        "expectedVersion": management["version"],
                    },
                )
                assert response.status_code == 200
                management = response.json()
                assert management["questions"][0]["label"] == "First detail"
                edited_row = {
                    **management["questions"][0],
                    "label": "Edited detail",
                    "section": "Requirements",
                    "status": "ready",
                }
                save_management(
                    questions=[edited_row],
                    sections=["Requirements"],
                    answers={row["id"]: "Edited notes"},
                )
                copied = {**management, "id": str(uuid4()), "title": "Renamed mobile brief (Copy)"}
                copied.pop("version")
                duplicate = client.post(f"{base}/briefs", json=copied, headers=owner)
                assert duplicate.status_code == 201
                assert duplicate.json()["answers"] == management["answers"]
                assert duplicate.json()["questions"] == management["questions"]
                save_management(questions=[], answers={})
                assert (
                    client.delete(
                        f"{management_route}?version={management['version']}", headers=owner
                    ).status_code
                    == 204
                )
                assert (
                    client.delete(
                        f"{base}/briefs/{copied['id']}?version=1", headers=owner
                    ).status_code
                    == 204
                )
                assert client.get(base, headers=owner).json()["briefs"] == []
                payload = {
                    "id": str(uuid4()),
                    "title": "Isolated storage verification",
                    "request": "Test",
                    "category": "Website",
                    "createdAt": "2026-12-11T12:00:00Z",
                    "questions": [],
                    "answers": {},
                }
                created = client.post(f"{base}/briefs", json=payload, headers=owner)
                assert created.status_code == 201, "Brief creation failed"
                assert created.json()["questions"] == []
                image = (
                    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8"
                    "/x8AAwMCAO+aZfoAAAAASUVORK5CYII="
                )
                edited = {
                    **created.json(),
                    "questions": [
                        {
                            "id": "q1",
                            "section": "Custom",
                            "label": "Audience",
                            "hint": "",
                            "attachments": [
                                {
                                    "id": "f1",
                                    "kind": "image",
                                    "name": "test.png",
                                    "mimeType": "image/png",
                                    "dataUrl": f"data:image/png;base64,{image}",
                                }
                            ],
                        }
                    ],
                    "answers": {"q1": "A saved answer"},
                    "planning": {"status": "ready", "plan": {"name": "Test"}},
                }
                route = f"{base}/briefs/{payload['id']}"
                updated = client.put(
                    route, json={"document": edited, "expectedVersion": 1}, headers=owner
                )
                assert updated.status_code == 200, updated.json()
                file = updated.json()["questions"][0]["attachments"][0]
                paths.append(file["storagePath"])
                assert httpx.get(file["dataUrl"], timeout=20).status_code == 200, (
                    "Signed file could not be read"
                )
                saved = client.get(base, headers=owner).json()["briefs"][0]
                assert saved["answers"] == {"q1": "A saved answer"} and saved["version"] == 2
                assert saved["planning"] == edited["planning"]
                assert (
                    client.put(
                        route, json={"document": payload, "expectedVersion": 1}, headers=owner
                    ).status_code
                    == 409
                )
                assert client.get(base, headers=other).status_code == 404
                assert (
                    client.put(
                        route, json={"document": payload, "expectedVersion": 2}, headers=other
                    ).status_code
                    == 403
                )
                assert client.delete(f"{route}?version=2", headers=other).status_code == 403
                public_headers = {"apikey": settings.supabase_key.get_secret_value(), **other}
                isolated = httpx.get(
                    f"{project}/rest/v1/briefs",
                    params={"id": f"eq.{payload['id']}"},
                    headers=public_headers,
                    timeout=20,
                )
                assert isolated.status_code == 200 and isolated.json() == [], (
                    "Database RLS isolation failed"
                )
                source = {"id": str(uuid4()), "name": "Test.md", "text": "Notes\nनमस्ते"}
                assert client.post(f"{base}/sources", json=source, headers=owner).status_code == 201
                assert client.get(base, headers=owner).json()["sources"] == [source]
                assert client.delete(f"{route}?version=1", headers=owner).status_code == 409
                assert client.delete(f"{route}?version=2", headers=owner).status_code == 204
                assert client.get(base, headers=owner).json()["briefs"] == []
            finally:
                # Only paths and random users created by this test are cleaned up.
                cleanup_ok = True
                if paths:
                    cleanup_ok = admin.request(
                        "DELETE", "/storage/v1/object/workspace-files", json={"prefixes": paths}
                    ).is_success
                for identifier in users:
                    cleanup_ok = (
                        admin.delete(
                            "/rest/v1/workspaces", params={"personal_owner": f"eq.{identifier}"}
                        ).is_success
                        and cleanup_ok
                    )
                    cleanup_ok = (
                        admin.delete(f"/auth/v1/admin/users/{identifier}").is_success and cleanup_ok
                    )
                assert cleanup_ok, "Live verification finished but a test resource needs cleanup"
