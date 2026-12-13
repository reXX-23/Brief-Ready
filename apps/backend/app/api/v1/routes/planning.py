from uuid import UUID

from fastapi import APIRouter, HTTPException, Request

from app.api.dependencies import AccessToken, CurrentUser, WorkspaceServiceDependency
from app.schemas.planning import PlanningRequest
from app.services.account_plans import AccountPlans
from app.services.planning_jobs import PlanningJobs

router = APIRouter(
    prefix="/workspaces/{workspace_id}/briefs/{brief_id}/planning", tags=["planning"]
)


def jobs(request: Request) -> PlanningJobs:
    if not hasattr(request.app.state, "planning_jobs"):
        request.app.state.planning_jobs = PlanningJobs(request.app.state.settings)
    return request.app.state.planning_jobs


async def authorized_brief(service, workspace_id, brief_id):
    await service.repository.require_write_access(workspace_id, brief_id)
    rows = await service.repository.request(
        "GET",
        "briefs",
        params={
            "id": f"eq.{brief_id}",
            "workspace_id": f"eq.{workspace_id}",
        },
    )
    if not rows:
        raise HTTPException(404, "Brief not found")
    return rows[0]


@router.post("/jobs", status_code=202)
async def start_job(
    workspace_id: UUID,
    brief_id: UUID,
    payload: PlanningRequest,
    request: Request,
    user: CurrentUser,
    token: AccessToken,
    service: WorkspaceServiceDependency,
):
    row = await authorized_brief(service, workspace_id, brief_id)
    settings = request.app.state.settings
    if not (settings.groq_api_keys or settings.adaption_api_key):
        raise HTTPException(
            503, "Add GROQ_API_KEY or ADAPTION_API_KEY to the Python backend .env and restart it."
        )
    if row["version"] != payload.expectedVersion:
        raise HTTPException(409, "This brief changed. Reload before generating a new plan.")
    document = row["document"]
    account = AccountPlans(service.repository)
    if any(q.get("attachments") for q in document.get("questions") or []):
        await account.require("files")
    # Persist references only. The worker reads private bytes with the user's RLS token.
    context = {
        "title": document.get("title", ""),
        "request": document.get("request", ""),
        "category": document.get("category", ""),
        "sections": document.get("sections", []),
        "hiddenDetailIds": (document.get("planning") or {}).get("hiddenDetailIds", []),
        "answers": {key: value[:20_000] for key, value in document.get("answers", {}).items()},
        "questions": [
            {
                **{key: value for key, value in q.items() if key != "attachments"},
                "attachments": [
                    {
                        key: file[key]
                        for key in ("id", "name", "kind", "mimeType", "storagePath")
                        if key in file
                    }
                    for file in q.get("attachments", [])
                ],
            }
            for q in document.get("questions") or []
        ],
    }
    messages = (document.get("planning") or {}).get("messages", [])
    history = messages[-12:]
    last_user = next(
        (item for item in reversed(messages) if item.get("role") == "user"), {}
    )
    source_id = last_user.get("sourceMessageId")
    source = next(
        (item for item in messages
         if item.get("id") == source_id and item.get("role") == "assistant"),
        None,
    )
    if source and source not in history:
        history = [source, *history]
    data = {
        **payload.model_dump(mode="json"),
        "context": context,
        "history": history,
        "manualEdits": (document.get("planning") or {}).get("manualEdits", []),
    }
    queue = jobs(request)
    job = queue.enqueue(str(user.id), str(workspace_id), str(brief_id), data)
    try:
        await account.reserve(f"planning:{job['id']}", job["reservation_secret"])
    except Exception:
        queue.cancel(job["id"])
        raise
    queue.resume(job, token)
    return queue.present(job)


@router.get("/jobs")
async def current_job(
    workspace_id: UUID,
    brief_id: UUID,
    request: Request,
    user: CurrentUser,
    token: AccessToken,
    service: WorkspaceServiceDependency,
):
    brief = await authorized_brief(service, workspace_id, brief_id)
    queue = jobs(request)
    row = queue.current(str(user.id), str(workspace_id), str(brief_id), brief["version"])
    if row is None:
        return None
    queue.resume(row, token)
    return queue.present(row)


@router.get("/jobs/{job_id}")
async def get_job(
    workspace_id: UUID,
    brief_id: UUID,
    job_id: UUID,
    request: Request,
    user: CurrentUser,
    token: AccessToken,
    service: WorkspaceServiceDependency,
):
    await authorized_brief(service, workspace_id, brief_id)
    queue = jobs(request)
    row = queue.get(str(job_id), str(user.id), str(workspace_id), str(brief_id))
    queue.resume(row, token)
    return queue.present(row)


@router.delete("/jobs/{job_id}")
async def cancel_job(
    workspace_id: UUID,
    brief_id: UUID,
    job_id: UUID,
    request: Request,
    user: CurrentUser,
    service: WorkspaceServiceDependency,
):
    await authorized_brief(service, workspace_id, brief_id)
    queue = jobs(request)
    row = queue.get(str(job_id), str(user.id), str(workspace_id), str(brief_id))
    cancelled = queue.cancel(row["id"])
    if cancelled:
        await AccountPlans(service.repository).refund(
            f"planning:{row['id']}", row["reservation_secret"]
        )
    return {"status": "cancelled" if cancelled else row["status"]}
