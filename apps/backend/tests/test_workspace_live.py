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
