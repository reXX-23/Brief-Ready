"""API/service contracts with a simulated RLS-aware Supabase transport.

These checks do not prove deployed SQL policies; live verification is opt-in.
"""

import base64
import json
from copy import deepcopy
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import AccessToken, get_auth_service, get_workspace_service
from app.core.config import Settings
from app.main import create_app
from app.repositories.workspaces import WorkspaceRepository
from app.services.supabase_auth import SupabaseAuth
from app.services.workspace_files import WorkspaceFiles
from app.services.workspaces import WorkspaceService

OWNER, OTHER, EDITOR, VIEWER = [str(uuid4()) for _ in range(4)]
WORKSPACE, OTHER_WORKSPACE = [str(uuid4()) for _ in range(2)]
BASE = f"/api/v1/workspaces/{WORKSPACE}"
PNG = base64.b64encode(b"synthetic image bytes").decode()


def brief(**values):
    return {
        "id": str(uuid4()),
        "title": "New project",
        "request": "Build a shop",
        "category": "Website",
        "createdAt": "2026-12-11T12:00:00Z",
        **values,
    }


def attachment(**values):
    return {
        "id": "file-1",
        "kind": "image",
        "name": "sample.png",
        "mimeType": "image/png",
        "dataUrl": f"data:image/png;base64,{PNG}",
        **values,
    }


def question(**values):
    return {
        "id": "question-1",
        "section": "Custom group",
        "label": "Who is it for?",
        "hint": "",
        **values,
    }


@pytest.fixture
def workspace_client():
    state = {
        "briefs": {},
        "brief_guests": {},
        "sources": {},
        "versions": [],
        "objects": {},
        "calls": [],
        "fail": None,
        "code": None,
        "uploads": 0,
        "mcp_creations": {},
        "plan": "premium",  # Existing storage tests exercise file-enabled accounts.
        "prompt_allowance": 2,
        "prompts_used": 0,
        "bonus_claimed": False,
        "intro_seen": False,
    }
    users = {
        "owner-token": OWNER,
        "other-token": OTHER,
        "editor-token": EDITOR,
        "viewer-token": VIEWER,
    }
    memberships = {
        WORKSPACE: {OWNER: "owner", EDITOR: "editor", VIEWER: "viewer"},
        OTHER_WORKSPACE: {OTHER: "owner"},
    }
    names = {WORKSPACE: "My Studio", OTHER_WORKSPACE: "Other Studio"}
    state["memberships"] = memberships

    def role(actor, workspace):
        return memberships.get(workspace, {}).get(actor)

    def error(code, status=400):
        return httpx.Response(status, json={"code": code, "message": "private-provider-error"})

    def handler(request):
        state["calls"].append(request)
        assert request.headers["apikey"] == "public-test-key"
        actor = users.get(request.headers.get("authorization", "").removeprefix("Bearer "))
        if not actor:
            return error("invalid-session", 401)
        path = request.url.path.rsplit("/", 1)[-1]
        if path == "user":
            return httpx.Response(200, json={"id": actor, "email": "member@example.com"})
        if state["fail"] == "network":
            raise httpx.ConnectError("private-provider-error", request=request)
        if state["code"]:
            return error(state["code"])
        body = (
            json.loads(request.content)
            if request.content and "application/json" in request.headers.get("content-type", "")
            else {}
        )
        if path in {"account_plan", "mark_plan_intro_seen", "claim_free_prompt_bonus"}:
            if path == "mark_plan_intro_seen":
                state["intro_seen"] = True
            if (
                path == "claim_free_prompt_bonus"
                and state["plan"] == "free"
                and not state["bonus_claimed"]
                and state["prompts_used"] >= state["prompt_allowance"]
            ):
                state["bonus_claimed"] = True
                state["prompt_allowance"] += 2
            paid = state["plan"] != "free"
            return httpx.Response(
                200,
                json={
                    "plan": state["plan"],
                    "files": paid,
                    "briefImages": True,
                    "preview": True,
                    "export": paid,
                    "promptLimit": state["prompt_allowance"],
                    "promptsUsed": state["prompts_used"],
                    "promptsRemaining": max(0, state["prompt_allowance"] - state["prompts_used"]),
                    "bonusAvailable": not state["bonus_claimed"]
                    and state["prompts_used"] >= state["prompt_allowance"],
                    "bonusClaimed": state["bonus_claimed"],
                    "introSeen": state["intro_seen"],
                    "freeTemplate": "Fashion shopping app",
                },
            )
        if path == "require_plan_feature":
            if state["plan"] == "free" and body["p_feature"] not in ("preview", "briefImages"):
                return httpx.Response(
                    402,
                    json={
                        "code": "PT402",
                        "message": json.dumps(
                            {
                                "code": "plan_required",
                                "feature": body["p_feature"],
                                "message": "Not available on Free.",
                            }
                        ),
                    },
                )
            return httpx.Response(200, json=None)
        if "/storage/v1/" in request.url.path:
            storage_path = request.url.path.split("workspace-files/")[-1]
            if "/object/sign/" in request.url.path:
                if state["fail"] == "sign" or storage_path not in state["objects"]:
                    return error("not_found", 404)
                return httpx.Response(
                    200,
                    json={
                        "signedURL": f"/object/sign/workspace-files/{storage_path}?token=temporary"
                    },
                )
            if request.method == "DELETE":
                for key in body["prefixes"]:
                    state["objects"].pop(key, None)
                return httpx.Response(200, json=[])
            if state["fail"] == "upload":
                return error("storage_error", 500)
            if state["fail"] == "upload_policy":
                return httpx.Response(
                    400,
                    json={
                        "statusCode": "403",
                        "error": "Unauthorized",
                        "message": "new row violates row-level security policy",
                    },
                )
            state["uploads"] += 1
            state["objects"][storage_path] = request.content
            return httpx.Response(200, json={"Key": storage_path})
        if path == "ensure_personal_workspace":
            identifier = OTHER_WORKSPACE if actor == OTHER else WORKSPACE
            return httpx.Response(200, json={"id": identifier, "name": "My Studio"})
        if path == "workspace_access":
            member_role = role(actor, body["p_workspace"])
            return httpx.Response(200, json=bool(member_role and member_role != "viewer"))
        if path == "brief_access":
            row = state["briefs"].get(body["p_brief"])
            member_role = role(actor, row["workspace_id"]) if row else None
            guest_role = state["brief_guests"].get((body["p_brief"], actor))
            if not body["p_write"]:
                return httpx.Response(200, json=bool(member_role or guest_role))
            return httpx.Response(
                200, json=bool((member_role and member_role != "viewer") or guest_role == "editor")
            )
        if path == "brief_members":
            return httpx.Response(
                200,
                json=[
                    {"brief_id": identifier, "role": guest_role}
                    for (identifier, member), guest_role in state["brief_guests"].items()
                    if member == actor
                ],
            )
        if path == "brief_people":
            row = state["briefs"].get(body["p_brief"])
            if not row or not (
                role(actor, row["workspace_id"]) or state["brief_guests"].get((row["id"], actor))
            ):
                return error("42501", 403)
            people = {
                member: {
                    "userId": member,
                    "name": f"Member {member[:8]}",
                    "role": member_role,
                    "scope": "workspace",
                }
                for member, member_role in memberships[row["workspace_id"]].items()
            }
            for (identifier, member), guest_role in state["brief_guests"].items():
                if identifier == row["id"] and member not in people:
                    people[member] = {
                        "userId": member,
                        "name": f"Guest {member[:8]}",
                        "role": guest_role,
                        "scope": "brief",
                    }
            return httpx.Response(200, json=list(people.values()))
        if path == "brief_activity":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": f"version-{row['version']}",
                        "action": "created" if row["version"] == 1 else "updated",
                        "actor": "Workspace owner",
                        "createdAt": row["document"]["updatedAt"],
                    }
                    for row in state["versions"]
                    if row["id"] == body["p_brief"]
                ],
            )
        if path == "leave_brief_access":
            row = state["briefs"][body["p_brief"]]
            current_role = role(actor, row["workspace_id"])
            if body["p_workspace"]:
                if current_role == "owner":
                    return httpx.Response(200, json={"error": "owner_cannot_leave"})
                if not current_role:
                    return httpx.Response(200, json={"error": "not_workspace_member"})
                del memberships[row["workspace_id"]][actor]
                for key in list(state["brief_guests"]):
                    if (
                        key[1] == actor
                        and state["briefs"][key[0]]["workspace_id"] == row["workspace_id"]
                    ):
                        del state["brief_guests"][key]
            else:
                if current_role:
                    return httpx.Response(200, json={"error": "workspace_access"})
                state["brief_guests"].pop((row["id"], actor), None)
            return httpx.Response(
                200,
                json={
                    "scope": "workspace" if body["p_workspace"] else "brief",
                    "workspaceId": row["workspace_id"],
                },
            )
        if path == "briefs" and "workspace_id" not in request.url.params:
            identifier = request.url.params.get("id", "").removeprefix("eq.")
            identifiers = (
                identifier[4:-1].split(",") if identifier.startswith("in.(") else [identifier]
            )
            rows = [
                row
                for row in state["briefs"].values()
                if (not identifier or row["id"] in identifiers)
                and (
                    role(actor, row["workspace_id"])
                    or state["brief_guests"].get((row["id"], actor))
                )
            ]
            return httpx.Response(200, json=deepcopy(rows))
        if path == "workspaces":
            if "id" not in request.url.params:
                return httpx.Response(
                    200,
                    json=[
                        {"id": target, "name": name}
                        for target, name in names.items()
                        if role(actor, target)
                    ],
                )
            target = request.url.params["id"].removeprefix("eq.")
            return httpx.Response(
                200, json=[{"id": target, "name": names[target]}] if role(actor, target) else []
            )
        if path == "create_workspace":
            target = str(uuid4())
            names[target] = body["p_name"]
            memberships[target] = {actor: "owner"}
            return httpx.Response(200, json={"id": target, "name": names[target]})
        if path in {"briefs", "workspace_sources", "workspace_members"}:
            target = request.url.params["workspace_id"].removeprefix("eq.")
            if not role(actor, target):
                return httpx.Response(200, json=[])
            if path == "workspace_members":
                rows = [
                    {"user_id": user, "role": member_role}
                    for user, member_role in memberships[target].items()
                ]
            else:
                rows = [
                    row
                    for row in state["briefs" if path == "briefs" else "sources"].values()
                    if row["workspace_id"] == target
                ]
            return httpx.Response(200, json=deepcopy(rows))
        workspace = body["p_workspace"]
        guest_write = (
            path == "save_workspace_brief"
            and state["brief_guests"].get((body.get("p_brief"), actor)) == "editor"
            and state["briefs"].get(body.get("p_brief"), {}).get("workspace_id") == workspace
        )
        if role(actor, workspace) not in {"owner", "admin", "editor"} and not guest_write:
            return error("42501", 403)
        if path == "rename_workspace":
            if role(actor, workspace) not in {"owner", "admin"}:
                return error("42501", 403)
            names[workspace] = body["p_name"]
            return httpx.Response(200, json={"id": workspace, "name": names[workspace]})
        if path == "add_workspace_source":
            identifier = body["p_id"]
            if identifier in state["sources"]:
                return error("23505", 409)
            row = {
                "id": identifier,
                "workspace_id": workspace,
                "name": body["p_name"],
                "text": body["p_text"],
            }
            state["sources"][identifier] = row
            return httpx.Response(200, json=row)
        if path == "create_mcp_brief":
            key = (actor, workspace, body["p_key"])
            previous = state["mcp_creations"].get(key)
            if previous:
                if previous["fingerprint"] != body["p_fingerprint"]:
                    return error("PT409", 409)
                row = state["briefs"].get(previous["id"])
                return httpx.Response(200, json=row) if row else error("PT410", 410)
            identifier = body["p_document"]["id"]
            row = {
                "id": identifier,
                "workspace_id": workspace,
                "version": 1,
                "document": deepcopy(body["p_document"]),
            }
            state["briefs"][identifier] = row
            state["versions"].append(deepcopy(row))
            state["mcp_creations"][key] = {"fingerprint": body["p_fingerprint"], "id": identifier}
            return httpx.Response(200, json=row)
        identifier = body["p_brief"]
        previous = state["briefs"].get(identifier)
        if previous and previous["workspace_id"] != workspace:
            return error("23505", 409)
        if state["fail"] == "save" or (
            previous and previous["version"] != body["p_expected_version"]
        ):
            return error("40001", 409)
        if not previous and body["p_expected_version"] is not None:
            return error("P0002", 404)
        if path == "delete_workspace_brief":
            del state["briefs"][identifier]
            state["versions"] = [row for row in state["versions"] if row["id"] != identifier]
            return httpx.Response(204)
        document = {**body["p_document"], "id": identifier, "updatedAt": "2026-12-11T13:00:00Z"}
        document.pop("version", None)
        if previous:
            document["createdAt"] = previous["document"]["createdAt"]
        row = {
            "id": identifier,
            "workspace_id": workspace,
            "version": previous["version"] + 1 if previous else 1,
            "document": document,
        }
        state["briefs"][identifier] = row
        state["versions"].append(deepcopy(row))
        return httpx.Response(200, json=row)

    async def auth_override():
        async with httpx.AsyncClient(
            base_url="https://test.supabase.co/auth/v1/",
            headers={"apikey": "public-test-key"},
            transport=httpx.MockTransport(handler),
        ) as client:
            yield SupabaseAuth(client)

    async def service_override(token: AccessToken):
        headers = {"apikey": "public-test-key", "Authorization": f"Bearer {token}"}
        async with httpx.AsyncClient(
            base_url="https://test.supabase.co/rest/v1/",
            headers=headers,
            transport=httpx.MockTransport(handler),
        ) as database:
            async with httpx.AsyncClient(
                base_url="https://test.supabase.co/storage/v1/",
                headers=headers,
                transport=httpx.MockTransport(handler),
            ) as storage:
                yield WorkspaceService(
                    WorkspaceRepository(database),
                    WorkspaceFiles(storage, "https://test.supabase.co"),
                )

    app = create_app(Settings(_env_file=None, environment="test"))
    app.dependency_overrides[get_auth_service] = auth_override
    app.dependency_overrides[get_workspace_service] = service_override
    with TestClient(app, headers={"Authorization": "Bearer owner-token"}) as client:
        yield client, state


def test_workspace_bootstrap_and_real_members(workspace_client):
    client, _ = workspace_client
    first = client.post("/api/v1/workspaces/current")
    assert first.status_code == 200
    assert first.headers["cache-control"] == "no-store"
    assert first.json()["id"] == WORKSPACE
    assert {"userId": OWNER, "role": "owner"} in first.json()["members"]
    assert first.json()["briefs"] == []
    assert client.post("/api/v1/workspaces/current").json() == first.json()


def test_manual_workspace_creation_listing_and_rename(workspace_client):
    client, _ = workspace_client
    created = client.post("/api/v1/workspaces", json={"name": "  Client Studio  "})
    assert created.status_code == 201
    identifier = created.json()["id"]
    assert created.json()["name"] == "Client Studio"
    snapshot = client.get(f"/api/v1/workspaces/{identifier}").json()
    assert snapshot["briefs"] == []
    assert snapshot["members"] == [{"userId": OWNER, "role": "owner"}]
    assert created.json() in client.get("/api/v1/workspaces").json()
    others = client.get("/api/v1/workspaces", headers={"Authorization": "Bearer other-token"})
    assert identifier not in [item["id"] for item in others.json()]
    renamed = client.patch(f"/api/v1/workspaces/{identifier}", json={"name": "New name"})
    assert renamed.status_code == 200
    assert client.get(f"/api/v1/workspaces/{identifier}").json()["name"] == "New name"


@pytest.mark.parametrize(
    "payload", [{"name": " "}, {"name": "x" * 81}, {"name": "Valid", "created_by": OTHER}]
)
def test_invalid_workspace_creation_is_rejected(workspace_client, payload):
    client, _ = workspace_client
    assert client.post("/api/v1/workspaces", json=payload).status_code == 422


@pytest.mark.parametrize("token", ["other-token", "editor-token", "viewer-token"])
def test_only_owner_or_admin_can_rename_workspace(workspace_client, token):
    client, _ = workspace_client
    assert (
        client.patch(
            BASE, json={"name": "Renamed"}, headers={"Authorization": f"Bearer {token}"}
        ).status_code
        == 403
    )


def test_manual_empty_questions_differ_from_omitted_questions(workspace_client):
    client, state = workspace_client
    for values in ({"questions": []}, {}):
        response = client.post(f"{BASE}/briefs", json=brief(**values))
        assert response.status_code == 201
        assert ("questions" in response.json()) == ("questions" in values)
    assert len(state["versions"]) == 2


def test_existing_review_brief_allows_status_and_heading_changes(workspace_client):
    client, state = workspace_client
    review = {
        "completed": False,
        "sourceQuote": "Build a shop",
        "isDeliverable": True,
        "clientQuestion": "Which products should be included?",
        "evidenceSource": "request",
        "confirmedByUser": False,
        "questionPriority": 1,
    }
    payload = brief(
        originalRequest="Build a shop",
        questions=[question(status="unclear", **review)],
    )
    # Reproduce an existing document written before the HTTP schema supported review.
    state["briefs"][payload["id"]] = {
        "id": payload["id"],
        "workspace_id": WORKSPACE,
        "document": deepcopy(payload),
        "version": 1,
    }
    loaded = client.get(BASE)
    assert loaded.status_code == 200
    document = loaded.json()["briefs"][0]
    for version, changes in enumerate(
        [{"status": "confirmed"}, {"section": "working-rex", "pillLabel": "working-rex"}],
        start=1,
    ):
        document["questions"][0].update(changes)
        saved = client.put(
            f"{BASE}/briefs/{payload['id']}",
            json={"document": document, "expectedVersion": version},
        )
        assert saved.status_code == 200
        document = saved.json()
    reloaded = client.get(BASE).json()["briefs"][0]
    assert reloaded["originalRequest"] == payload["originalRequest"]
    assert reloaded["questions"][0]["status"] == "confirmed"
    assert reloaded["questions"][0]["section"] == "working-rex"
    assert all(reloaded["questions"][0][key] == value for key, value in review.items())


def test_answers_custom_fields_planning_and_versions_survive_reload(workspace_client):
    client, state = workspace_client
    payload = brief(
        questions=[question(pillLabel="Custom", statusLabel="Review", tone="purple")],
        answers={"question-1": "Independent makers"},
        members=["Display name"],
        columnLabels={
            "detail": "Task",
            "notes": "Description",
            "category": "Team",
            "status": "Progress",
        },
        statusOptions=[
            {"label": "Draft", "status": "draft"},
            {"label": "Review", "status": "in-progress"},
        ],
        planning={"status": "ready", "plan": {"name": "Shop", "pages": []}},
    )
    created = client.post(f"{BASE}/briefs", json=payload).json()
    updated = {**created, "title": "Renamed", "answers": {"question-1": "Students"}}
    response = client.put(
        f"{BASE}/briefs/{payload['id']}", json={"document": updated, "expectedVersion": 1}
    )
    assert response.status_code == 200
    assert response.json()["version"] == 2
    saved = client.get(BASE).json()["briefs"][0]
    assert saved["answers"] == {"question-1": "Students"}
    assert saved["questions"][0]["id"] == "question-1"
    assert saved["questions"][0]["pillLabel"] == "Custom"
    assert saved["members"] == ["Display name"]
    assert saved["planning"] == payload["planning"]
    assert saved["statusOptions"] == payload["statusOptions"]
    assert saved["columnLabels"] == payload["columnLabels"]
    assert [row["version"] for row in state["versions"]] == [1, 2]


@pytest.mark.parametrize("labels", [{"detail": " "}, {"notes": "x" * 81}, {"unknown": "Name"}])
def test_invalid_column_labels_are_rejected(workspace_client, labels):
    client, state = workspace_client
    response = client.post(f"{BASE}/briefs", json=brief(columnLabels=labels))
    assert response.status_code == 422
    assert not state["versions"]


@pytest.mark.parametrize("status", ["confirmed", "unclear", "missing"])
def test_requirement_status_survives_save_and_reload(workspace_client, status):
    client, _ = workspace_client
    payload = brief(
        questions=[question(status="unclear")],
        answers={"question-1": "A populated answer does not confirm scope"},
        statusOptions=[{"label": status.title(), "status": status}],
    )
    response = client.post(f"{BASE}/briefs", json=payload)
    assert response.status_code == 201
    document = response.json()
    document["questions"][0]["status"] = status
    saved = client.put(
        f"{BASE}/briefs/{payload['id']}",
        json={"document": document, "expectedVersion": 1},
    )
    assert saved.status_code == 200
    reloaded = client.get(BASE).json()["briefs"][0]
    assert reloaded["questions"][0]["status"] == status
    assert reloaded["statusOptions"] == payload["statusOptions"]


@pytest.mark.parametrize(
    "options",
    [
        [],
        [{"label": "Review", "status": "review"}],
        [{"label": "Review", "status": "draft"}, {"label": "review", "status": "ready"}],
        [{"label": " ", "status": "draft"}],
    ],
)
def test_invalid_status_options_are_rejected(workspace_client, options):
    client, state = workspace_client
    response = client.post(f"{BASE}/briefs", json=brief(statusOptions=options))
    assert response.status_code == 422
    assert not state["versions"]


def test_metadata_save_skips_redundant_permission_round_trip(workspace_client):
    client, state = workspace_client
    payload = brief(questions=[question(status="draft")])
    created = client.post(f"{BASE}/briefs", json=payload).json()
    created["questions"][0]["status"] = "ready"
    state["calls"].clear()
    response = client.put(
        f"{BASE}/briefs/{payload['id']}",
        json={"document": created, "expectedVersion": 1},
    )
    assert response.status_code == 200
    assert response.json()["questions"][0]["status"] == "ready"
    paths = [call.url.path.rsplit("/", 1)[-1] for call in state["calls"]]
    assert "save_workspace_brief" in paths
    assert "workspace_access" not in paths
    assert "brief_access" not in paths


def test_stale_save_and_delete_leave_newer_content_intact(workspace_client):
    client, state = workspace_client
    payload = brief()
    client.post(f"{BASE}/briefs", json=payload)
    route = f"{BASE}/briefs/{payload['id']}"
    assert (
        client.put(
            route, json={"document": {**payload, "title": "Newer"}, "expectedVersion": 1}
        ).status_code
        == 200
    )
    assert client.put(route, json={"document": payload, "expectedVersion": 1}).status_code == 409
    assert client.delete(f"{route}?version=1").status_code == 409
    assert state["briefs"][payload["id"]]["document"]["title"] == "Newer"
    assert client.delete(f"{route}?version=2").status_code == 204
    assert client.get(BASE).json()["briefs"] == []


@pytest.mark.parametrize("token", ["other-token", "viewer-token"])
def test_non_members_and_viewers_cannot_write_or_upload(workspace_client, token):
    client, state = workspace_client
    headers = {"Authorization": f"Bearer {token}"}
    payload = brief(questions=[question(attachments=[attachment()])])
    assert client.post(f"{BASE}/briefs", json=payload, headers=headers).status_code == 403
    assert state["uploads"] == 0
    assert state["briefs"] == {}
    expected = 404 if token == "other-token" else 200
    assert client.get(BASE, headers=headers).status_code == expected


def test_editor_can_write_and_other_account_isolated(workspace_client):
    client, _ = workspace_client
    assert (
        client.post(
            f"{BASE}/briefs", json=brief(), headers={"Authorization": "Bearer editor-token"}
        ).status_code
        == 201
    )
    other = client.post(
        "/api/v1/workspaces/current", headers={"Authorization": "Bearer other-token"}
    )
    assert other.json()["id"] == OTHER_WORKSPACE
    assert other.json()["briefs"] == []


def test_attachments_stored_privately_and_reused_without_reupload(workspace_client):
    client, state = workspace_client
    payload = brief(questions=[question(attachments=[attachment()])])
    created = client.post(f"{BASE}/briefs", json=payload)
    assert created.status_code == 201
    file = created.json()["questions"][0]["attachments"][0]
    assert file["storagePath"].startswith(f"{WORKSPACE}/{payload['id']}/")
    assert file["dataUrl"].startswith("https://test.supabase.co/storage/v1/object/sign/")
    stored = state["briefs"][payload["id"]]["document"]["questions"][0]["attachments"][0]
    assert "dataUrl" not in stored
    response = client.put(
        f"{BASE}/briefs/{payload['id']}", json={"document": created.json(), "expectedVersion": 1}
    )
    assert response.status_code == 200
    assert state["uploads"] == 1
    assert (
        client.get(BASE).json()["briefs"][0]["questions"][0]["attachments"][0]["storagePath"]
        == file["storagePath"]
    )


@pytest.mark.parametrize("failure,status", [("upload", 503), ("save", 409)])
def test_file_or_database_failure_leaves_no_brief_or_uploaded_object(
    workspace_client, failure, status
):
    client, state = workspace_client
    state["fail"] = failure
    response = client.post(
        f"{BASE}/briefs", json=brief(questions=[question(attachments=[attachment()])])
    )
    assert response.status_code == status
    assert state["objects"] == {}
    assert state["briefs"] == {}


def test_preview_failure_after_commit_keeps_the_saved_file(workspace_client):
    client, state = workspace_client
    state["fail"] = "sign"
    response = client.post(
        f"{BASE}/briefs", json=brief(questions=[question(attachments=[attachment()])])
    )
    assert response.status_code == 503
    assert len(state["briefs"]) == len(state["objects"]) == 1
    state["fail"] = None
    assert len(client.get(BASE).json()["briefs"]) == 1


def test_upload_policy_failure_returns_actionable_code_without_saving(workspace_client):
    client, state = workspace_client
    state["fail"] = "upload_policy"
    response = client.post(
        f"{BASE}/briefs", json=brief(questions=[question(attachments=[attachment()])])
    )
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "workspace_file_policy_denied"
    assert "row-level" not in response.text
    assert state["briefs"] == state["objects"] == {}


def test_activity_is_scoped_and_guest_can_leave_without_deleting_the_brief(workspace_client):
    client, state = workspace_client
    saved = client.post(f"{BASE}/briefs", json=brief()).json()
    other = client.post(f"{BASE}/briefs", json=brief()).json()
    state["brief_guests"][(saved["id"], OTHER)] = "viewer"
    headers = {"Authorization": "Bearer other-token"}
    route = f"/api/v1/shared-briefs/{saved['id']}"
    assert client.get(f"{route}/activity", headers=headers).json()[0]["action"] == "created"
    assert (
        client.get(f"/api/v1/shared-briefs/{other['id']}/activity", headers=headers).status_code
        == 404
    )
    response = client.post(f"{route}/leave", headers=headers, json={"scope": "brief"})
    assert response.status_code == 200
    assert client.get(route, headers=headers).status_code == 404
    assert client.get(f"{route}/members", headers=headers).status_code == 404
    assert client.get(f"{route}/activity", headers=headers).status_code == 404
    assert saved["id"] in state["briefs"] and other["id"] in state["briefs"]


def test_owner_cannot_leave_and_workspace_viewer_can_leave_all_access(workspace_client):
    client, state = workspace_client
    saved = client.post(f"{BASE}/briefs", json=brief()).json()
    route = f"/api/v1/shared-briefs/{saved['id']}"
    assert client.post(f"{route}/leave", json={"scope": "workspace"}).status_code == 409
    headers = {"Authorization": "Bearer viewer-token"}
    assert (
        client.post(f"{route}/leave", headers=headers, json={"scope": "brief"}).status_code == 409
    )
    state["brief_guests"][(saved["id"], VIEWER)] = "editor"
    assert (
        client.post(f"{route}/leave", headers=headers, json={"scope": "workspace"}).status_code
        == 200
    )
    assert client.get(BASE, headers=headers).status_code == 404
    assert client.get(route, headers=headers).status_code == 404
    assert saved["id"] in state["briefs"]


@pytest.mark.parametrize("guest_role", ["viewer", "editor"])
def test_brief_guest_access_does_not_grant_workspace_or_sibling_access(
    workspace_client, guest_role
):
    client, state = workspace_client
    first = client.post(
        f"{BASE}/briefs", json=brief(questions=[question()], answers={"question-1": "Notes"})
    ).json()
    sibling = client.post(f"{BASE}/briefs", json=brief()).json()
    state["brief_guests"][(first["id"], OTHER)] = guest_role
    headers = {"Authorization": "Bearer other-token"}
    route = f"/api/v1/shared-briefs/{first['id']}"
    response = client.get(route, headers=headers)
    assert response.status_code == 200
    assert response.json()["canEdit"] == (guest_role == "editor")
    roster = client.get(f"{route}/members", headers=headers)
    assert roster.status_code == 200
    assert roster.json()["count"] == 4
    assert {person["userId"] for person in roster.json()["members"]} == {
        OWNER,
        EDITOR,
        VIEWER,
        OTHER,
    }
    assert (
        next(person for person in roster.json()["members"] if person["userId"] == OTHER)["scope"]
        == "brief"
    )
    assert all(
        set(person) == {"userId", "name", "role", "scope"} for person in roster.json()["members"]
    )
    assert (
        client.get(f"/api/v1/shared-briefs/{sibling['id']}/members", headers=headers).status_code
        == 404
    )
    guests = client.get("/api/v1/shared-briefs?guest_only=true", headers=headers)
    assert guests.status_code == 200
    assert [(row["id"], row["role"]) for row in guests.json()] == [(first["id"], guest_role)]
    assert "answers" not in guests.json()[0] and "document" not in guests.json()[0]
    state["brief_guests"][(first["id"], OWNER)] = "viewer"
    assert client.get("/api/v1/shared-briefs?guest_only=true").json() == []
    assert client.get(BASE, headers=headers).status_code == 404
    assert client.get(f"/api/v1/shared-briefs/{sibling['id']}", headers=headers).status_code == 404
    assert [row["id"] for row in client.get("/api/v1/shared-briefs", headers=headers).json()] == [
        first["id"]
    ]
    edited = {**first, "answers": {"question-1": "Guest edits"}}
    result = client.put(route, headers=headers, json={"document": edited, "expectedVersion": 1})
    assert result.status_code == (200 if guest_role == "editor" else 403)
    assert client.post(f"{BASE}/briefs", headers=headers, json=brief()).status_code == 403
    assert (
        client.delete(f"{BASE}/briefs/{first['id']}?version=2", headers=headers).status_code == 403
    )


@pytest.mark.parametrize(
    "file",
    [
        attachment(dataUrl="data:image/png;base64,!!!"),
        attachment(dataUrl=f"data:image/png-executable;base64,{PNG}"),
        attachment(mimeType="image/svg+xml"),
        attachment(storagePath=f"{OTHER_WORKSPACE}/{uuid4()}/{uuid4()}"),
        attachment(storagePath=f"{WORKSPACE}/{uuid4()}/{uuid4()}"),
        attachment(dataUrl="data:image/png;base64," + base64.b64encode(b"x" * 1_048_577).decode()),
    ],
)
def test_invalid_and_foreign_attachments_rejected(workspace_client, file):
    client, state = workspace_client
    response = client.post(f"{BASE}/briefs", json=brief(questions=[question(attachments=[file])]))
    assert response.status_code == 422
    assert state["objects"] == {}
    assert state["briefs"] == {}


@pytest.mark.parametrize(
    "values",
    [
        {"title": " "},
        {"id": "invalid"},
        {"questions": [question(), question()]},
        {"members": [{"id": OWNER, "role": "owner"}]},
        {"created_by": OTHER},
        {"answers": {"question-1": "x" * 100_001}},
        {"planning": {"text": "x" * 250_001}},
    ],
)
def test_invalid_content_and_author_spoofing_rejected(workspace_client, values):
    client, state = workspace_client
    response = client.post(f"{BASE}/briefs", json=brief(**values))
    assert response.status_code == 422
    assert state["briefs"] == {}
    assert all("input" not in detail for detail in response.json()["detail"])


def test_request_and_template_defaults_and_question_deletion(workspace_client):
    client, _ = workspace_client
    payload = brief(
        templateName="Shop template", questions=[question()], answers={"question-1": "Buyers"}
    )
    assert client.post(f"{BASE}/briefs", json=payload).status_code == 201
    edited = {**payload, "questions": [], "answers": {}}
    response = client.put(
        f"{BASE}/briefs/{payload['id']}", json={"document": edited, "expectedVersion": 1}
    )
    assert response.status_code == 200
    assert response.json()["questions"] == []
    assert response.json()["answers"] == {}
    assert response.json()["templateName"] == "Shop template"


def test_mismatched_brief_id_invalid_version_and_missing_brief(workspace_client):
    client, _ = workspace_client
    payload = brief()
    route = f"{BASE}/briefs/{uuid4()}"
    assert client.put(route, json={"document": payload, "expectedVersion": 1}).status_code == 422
    route = f"{BASE}/briefs/{payload['id']}"
    assert client.put(route, json={"document": payload, "expectedVersion": 0}).status_code == 422
    assert client.put(route, json={"document": payload, "expectedVersion": 1}).status_code == 404
    assert client.delete(route).status_code == 422


def test_source_text_round_trip_and_unicode_byte_limit(workspace_client):
    client, _ = workspace_client
    payload = {"id": str(uuid4()), "name": "Notes.md", "text": "Client's notes\nUnicode: नमस्ते"}
    assert client.post(f"{BASE}/sources", json=payload).json() == payload
    assert client.get(BASE).json()["sources"] == [payload]
    assert (
        client.post(f"{BASE}/sources", json={**payload, "text": "अ" * 170_000}).status_code == 422
    )


@pytest.mark.parametrize(
    "code,status", [("PGRST202", 503), ("PGRST205", 503), ("42501", 403), ("40001", 409)]
)
def test_provider_errors_are_safe(workspace_client, code, status):
    client, state = workspace_client
    state["code"] = code
    response = client.post("/api/v1/workspaces/current")
    assert response.status_code == status
    assert "private-provider-error" not in response.text


def test_invalid_session_and_storage_outage(workspace_client):
    client, state = workspace_client
    assert client.get(BASE, headers={"Authorization": "Bearer invalid"}).status_code == 401
    state["fail"] = "network"
    assert client.post("/api/v1/workspaces/current").status_code == 503


@pytest.mark.parametrize("chunked", [False, True])
def test_request_size_limit_with_content_length_or_chunked_body(
    workspace_client, monkeypatch, chunked
):
    from app.core import request_limits

    monkeypatch.setattr(request_limits, "MAX_WORKSPACE_BODY", 1000)
    client, state = workspace_client
    content = b"x" * 1001
    response = client.post(f"{BASE}/briefs", content=iter([content]) if chunked else content)
    assert response.status_code == 413
    assert response.headers["cache-control"] == "no-store"
    assert state["calls"] == []


def test_delete_cross_account_is_forbidden(workspace_client):
    client, _ = workspace_client
    payload = brief()
    client.post(f"{BASE}/briefs", json=payload)
    response = client.delete(
        f"{BASE}/briefs/{payload['id']}?version=1", headers={"Authorization": "Bearer other-token"}
    )
    assert response.status_code == 403
    assert len(client.get(BASE).json()["briefs"]) == 1
