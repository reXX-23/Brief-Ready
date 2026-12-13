"""Opt-in verification of actual invitation transactions, guest RLS and private files."""

import os
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

pytestmark = pytest.mark.skipif(
    os.environ.get("BRIEFREADY_RUN_WORKSPACE_LIVE_TESTS") != "1",
    reason="Requires explicit development project and invitation migration",
)


def test_live_invitations_and_brief_guest_isolation():
    settings = Settings()
    assert settings.environment == "development" and settings.auth_test_mode
    key = settings.supabase_admin_key.get_secret_value()
    admin_headers = {"apikey": key}
    if key.startswith("eyJ"):
        admin_headers["Authorization"] = f"Bearer {key}"
    users, workspaces = [], []
    with httpx.Client(
        base_url=str(settings.supabase_url), headers=admin_headers, timeout=20
    ) as admin:
        preflight = admin.get("/rest/v1/invitations", params={"select": "id", "limit": "0"})
        assert preflight.status_code == 200, "Apply 202612120002_invitations.sql first"
        schema = admin.get("/rest/v1/")
        assert schema.is_success and "/rpc/brief_people" in schema.json().get("paths", {}), (
            "Apply 202612120003_brief_people.sql first"
        )
        assert "/rpc/brief_activity" in schema.json().get("paths", {}), (
            "Apply 202612120004_brief_activity_leave.sql first"
        )
        with TestClient(create_app(settings), client=("127.0.0.1", 50001)) as client:
            try:
                sessions, emails = [], []
                for _ in range(3):
                    email = f"invitation-check-{uuid4().hex}@example.com"
                    response = client.post(
                        "/api/v1/auth/verify-email", json={"email": email, "token": "123456"}
                    )
                    assert response.status_code == 200
                    session = response.json()
                    users.append(session["user"]["id"])
                    emails.append(email)
                    sessions.append({"Authorization": f"Bearer {session['access_token']}"})
                owner, guest, other = sessions
                # Guest/file RLS tests need file-enabled, isolated test accounts.
                for test_user in users:
                    assert admin.patch(
                        "/rest/v1/account_plans",
                        params={"user_id": f"eq.{test_user}"},
                        json={"plan": "premium"},
                    ).is_success, "Apply 202612130002_account_plans.sql first"
                workspace = client.post("/api/v1/workspaces/current", headers=owner).json()["id"]
                workspaces.append(workspace)
                base = f"/api/v1/workspaces/{workspace}"
                documents = []
                for title in ["Shared with client", "Private sibling"]:
                    payload = {
                        "id": str(uuid4()),
                        "title": title,
                        "request": "Test",
                        "category": "Website",
                        "createdAt": "2026-12-12T00:00:00Z",
                        "questions": [],
                        "answers": {},
                    }
                    created = client.post(f"{base}/briefs", headers=owner, json=payload)
                    assert created.status_code == 201
                    documents.append(created.json())
                first, sibling = documents

                def invite(**values):
                    response = client.post(
                        "/api/v1/invitations",
                        headers=owner,
                        json={
                            "workspaceId": workspace,
                            "scope": "brief",
                            "briefId": first["id"],
                            "role": "viewer",
                            "method": "code",
                            **values,
                        },
                    )
                    assert response.status_code == 201, response.json()
                    return response.json()

                invitation = invite()
                accept = {"secret": invitation["code"], "method": "code"}
                assert (
                    client.post(
                        "/api/v1/invitations/accept", headers=guest, json=accept
                    ).status_code
                    == 200
                )
                assert (
                    client.post(
                        "/api/v1/invitations/accept", headers=guest, json=accept
                    ).status_code
                    == 400
                )
                assert client.get(base, headers=guest).status_code == 404
                shared = client.get(f"/api/v1/shared-briefs/{first['id']}", headers=guest)
                assert shared.status_code == 200 and shared.json()["canEdit"] is False
                roster = client.get(f"/api/v1/shared-briefs/{first['id']}/members", headers=guest)
                assert roster.status_code == 200
                assert roster.json()["count"] == 2
                assert {person["userId"] for person in roster.json()["members"]} == {
                    users[0],
                    users[1],
                }
                assert (
                    client.get(
                        f"/api/v1/shared-briefs/{sibling['id']}/members", headers=guest
                    ).status_code
                    == 404
                )
                assert (
                    client.get(f"/api/v1/shared-briefs/{sibling['id']}", headers=guest).status_code
                    == 404
                )
                assert (
                    client.put(
                        f"/api/v1/shared-briefs/{first['id']}",
                        headers=guest,
                        json={"document": first, "expectedVersion": 1},
                    ).status_code
                    == 403
                )
                visible = client.get("/api/v1/shared-briefs", headers=guest).json()
                assert [row["id"] for row in visible] == [first["id"]]
                memberships = admin.get(
                    "/rest/v1/workspace_members", params={"user_id": f"eq.{users[1]}"}
                )
                assert memberships.json() == []
                assert (
                    client.post(
                        f"/api/v1/shared-briefs/{first['id']}/leave",
                        headers=owner,
                        json={"scope": "workspace"},
                    ).status_code
                    == 409
                )
                left = client.post(
                    f"/api/v1/shared-briefs/{first['id']}/leave",
                    headers=guest,
                    json={"scope": "brief"},
                )
                assert left.status_code == 200
                assert (
                    client.get(f"/api/v1/shared-briefs/{first['id']}", headers=guest).status_code
                    == 404
                )
                assert client.get(base, headers=owner).status_code == 200
                activity = client.get(
                    f"/api/v1/shared-briefs/{first['id']}/activity", headers=owner
                )
                assert activity.status_code == 200 and any(
                    event["action"] == "left_brief" for event in activity.json()
                )

                revoked = invite()
                assert (
                    client.delete(
                        f"/api/v1/invitations/{revoked['invitation']['id']}", headers=owner
                    ).status_code
                    == 204
                )
                assert (
                    client.post(
                        "/api/v1/invitations/accept",
                        headers=other,
                        json={"secret": revoked["code"], "method": "code"},
                    ).status_code
                    == 400
                )

                # Concurrent recipients cannot both consume a single-use workspace invitation.
                linked = invite(method="link")
                assert linked["code"] is None
                token = linked["link"].split("#token=", 1)[1]
                accepted_link = client.post(
                    "/api/v1/invitations/accept",
                    headers=other,
                    json={"secret": token, "method": "link"},
                )
                assert accepted_link.status_code == 200
                assert accepted_link.json()["briefId"] == first["id"]
                linked_brief = client.get(f"/api/v1/shared-briefs/{first['id']}", headers=other)
                assert linked_brief.status_code == 200
                assert linked_brief.json()["canEdit"] is False
                unrestricted = invite(scope="workspace", briefId=None, role="editor")
                body = {"secret": unrestricted["code"], "method": "code"}
                with ThreadPoolExecutor(max_workers=2) as pool:
                    responses = list(
                        pool.map(
                            lambda headers: (
                                client.post(
                                    "/api/v1/invitations/accept",
                                    headers=headers,
                                    json=body,
                                ).status_code
                            ),
                            [guest, other],
                        )
                    )
                assert sorted(responses) == [200, 400]
                # Hashes are never exposed in invitation listing.
                listed = client.get(
                    "/api/v1/invitations", headers=owner, params={"workspace_id": workspace}
                )
                assert listed.status_code == 200
                assert "token_hash" not in listed.text and "code_hash" not in listed.text
            finally:
                for workspace in workspaces:
                    assert admin.delete(
                        "/rest/v1/workspaces", params={"id": f"eq.{workspace}"}
                    ).is_success
                for user in users:
                    assert admin.delete(f"/auth/v1/admin/users/{user}").is_success
