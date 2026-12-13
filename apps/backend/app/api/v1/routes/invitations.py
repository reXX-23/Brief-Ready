from uuid import UUID

from fastapi import APIRouter, HTTPException, Response

from app.api.dependencies import (
    CurrentUser,
    InvitationServiceDependency,
    WorkspaceServiceDependency,
)
from app.schemas.invitation import AcceptInvitation, CreateInvitation, LeaveBrief
from app.schemas.workspace import SaveBrief
from app.services.invitations import brief_invitation_blocked_reason

router = APIRouter(tags=["invitations"])


@router.post("/invitations", status_code=201)
async def create_invitation(
    payload: CreateInvitation, user: CurrentUser, service: InvitationServiceDependency
):
    return await service.create(payload)


@router.get("/invitations")
async def list_invitations(
    workspace_id: UUID, user: CurrentUser, service: InvitationServiceDependency
):
    return await service.list(workspace_id)


@router.post("/invitations/accept")
async def accept_invitation(
    payload: AcceptInvitation, user: CurrentUser, service: InvitationServiceDependency
):
    return await service.accept(payload)


@router.delete("/invitations/{invitation_id}", status_code=204)
async def revoke_invitation(
    invitation_id: UUID, user: CurrentUser, service: InvitationServiceDependency
):
    await service.revoke(invitation_id)
    return Response(status_code=204)


@router.get("/shared-briefs")
async def shared_briefs(
    user: CurrentUser, service: WorkspaceServiceDependency, guest_only: bool = False
):
    guest_roles = {}
    workspace_ids = set()
    if guest_only:
        memberships = await service.repository.request(
            "GET",
            "brief_members",
            params={
                "user_id": f"eq.{user.id}",
                "select": "brief_id,role",
            },
        )
        guest_roles = {row["brief_id"]: row["role"] for row in memberships}
        if not guest_roles:
            return []
        workspace_ids = {row["id"] for row in await service.repository.list_workspaces()}
    rows = await service.repository.request(
        "GET",
        "briefs",
        params={
            "select": "id,workspace_id,document",
            "order": "updated_at.desc",
            "limit": "100",
            **(
                {"id": "in.(" + ",".join(str(UUID(identifier)) for identifier in guest_roles) + ")"}
                if guest_only
                else {}
            ),
        },
    )
    if guest_only:
        return [
            {
                "id": row["id"],
                "title": row["document"]["title"],
                "category": row["document"]["category"],
                "role": guest_roles[row["id"]],
                "detailCount": len(row["document"]["questions"])
                if row["document"].get("questions") is not None
                else None,
                "answeredCount": sum(
                    bool(
                        row["document"].get("answers", {}).get(question["id"], "").strip()
                        or question.get("attachments")
                    )
                    for question in row["document"].get("questions") or []
                ),
                "createdAt": row["document"]["createdAt"],
                "updatedAt": row["document"].get("updatedAt", row["document"]["createdAt"]),
            }
            for row in rows
            if row["id"] in guest_roles and row["workspace_id"] not in workspace_ids
        ]
    return [{"id": row["id"], "title": row["document"]["title"]} for row in rows]


async def permitted_brief(brief_id: UUID, service):
    rows = await service.repository.request("GET", "briefs", params={"id": f"eq.{brief_id}"})
    if not rows:
        raise HTTPException(404, "Brief not found")
    return rows[0]


@router.get("/shared-briefs/{brief_id}/members")
async def brief_members(brief_id: UUID, user: CurrentUser, service: WorkspaceServiceDependency):
    # RLS verifies visibility before the scoped function exposes display names/roles.
    row = await permitted_brief(brief_id, service)
    people = await service.repository.request(
        "POST", "rpc/brief_people", body={"p_brief": str(brief_id)}
    )
    memberships = await service.repository.request(
        "GET",
        "workspace_members",
        params={
            "workspace_id": f"eq.{row['workspace_id']}",
            "user_id": f"eq.{user.id}",
            "select": "user_id,role",
        },
    )
    role = next(
        (member["role"] for member in memberships if member["user_id"] == str(user.id)), None
    )
    return {
        "count": len(people),
        "members": people,
        "workspaceId": row["workspace_id"],
        "canInvite": role in ("owner", "admin"),
        "invitationBlockedReason": brief_invitation_blocked_reason(row["document"]),
        "isOwner": role == "owner",
        "canLeaveBrief": role is None,
        "canLeaveWorkspace": role in ("admin", "editor", "viewer"),
    }


@router.get("/shared-briefs/{brief_id}/activity")
async def brief_activity(brief_id: UUID, user: CurrentUser, service: WorkspaceServiceDependency):
    await permitted_brief(brief_id, service)
    return await service.repository.request(
        "POST", "rpc/brief_activity", body={"p_brief": str(brief_id)}
    )


@router.post("/shared-briefs/{brief_id}/leave")
async def leave_brief(
    brief_id: UUID, payload: LeaveBrief, user: CurrentUser, service: WorkspaceServiceDependency
):
    await permitted_brief(brief_id, service)
    result = await service.repository.request(
        "POST",
        "rpc/leave_brief_access",
        body={
            "p_brief": str(brief_id),
            "p_workspace": payload.scope == "workspace",
        },
    )
    if result.get("error"):
        raise HTTPException(
            409,
            "Owners must transfer ownership before leaving; "
            "workspace members must leave their workspace",
        )
    return result


@router.get("/shared-briefs/{brief_id}")
async def shared_brief(brief_id: UUID, user: CurrentUser, service: WorkspaceServiceDependency):
    row = await permitted_brief(brief_id, service)
    can_edit = await service.repository.request(
        "POST",
        "rpc/brief_access",
        body={
            "p_brief": str(brief_id),
            "p_write": True,
        },
    )
    return {"document": await service.present(row), "canEdit": can_edit is True}


@router.put("/shared-briefs/{brief_id}")
async def update_shared_brief(
    brief_id: UUID,
    payload: SaveBrief,
    user: CurrentUser,
    service: WorkspaceServiceDependency,
):
    if payload.document.id != brief_id:
        raise HTTPException(422, "Brief ID does not match the request")
    row = await permitted_brief(brief_id, service)
    return await service.save(UUID(row["workspace_id"]), payload.document, payload.expectedVersion)
