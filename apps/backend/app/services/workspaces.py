import asyncio
from copy import deepcopy
from uuid import UUID

from app.repositories.workspaces import WorkspaceRepository
from app.schemas.workspace import BriefDocument, SourceDocument
from app.services.account_plans import FREE_TEMPLATE, AccountPlans
from app.services.workspace_files import WorkspaceFiles


def attachments(document: dict):
    for question in document.get("questions") or []:
        yield from question.get("attachments") or []


def file_urls(value):
    if isinstance(value, dict):
        return any(
            (key == "dataUrl" and bool(item)) or file_urls(item) for key, item in value.items()
        )
    return isinstance(value, list) and any(file_urls(item) for item in value)


def redact_file_urls(value):
    if isinstance(value, dict):
        for key, item in value.items():
            if key == "dataUrl":
                value[key] = ""
            else:
                redact_file_urls(item)
    elif isinstance(value, list):
        for item in value:
            redact_file_urls(item)


class WorkspaceService:
    def __init__(self, repository: WorkspaceRepository, files: WorkspaceFiles):
        self.repository = repository
        self.files = files
        self.plans = AccountPlans(repository)

    async def present(self, row: dict):
        document = deepcopy(row["document"])
        workspace_id, brief_id = UUID(row["workspace_id"]), UUID(row["id"])
        semaphore = asyncio.Semaphore(8)
        has_files = any(True for _ in attachments(document)) or file_urls(document)
        file_access = not has_files or await self.plans.allows("files")
        image_access = file_access or await self.plans.allows("briefImages")
        if not file_access:
            redact_file_urls(document)

        async def preview(file):
            if not file_access and not (image_access and file.get("kind") == "image"):
                file["dataUrl"] = ""
                return
            path = file.get("storagePath")
            self.files.check_path(path or "", workspace_id, brief_id)
            async with semaphore:
                file["dataUrl"] = await self.files.sign(path)

        await asyncio.gather(*(preview(file) for file in attachments(document)))
        return {**document, "version": row["version"]}

    async def current(self):
        workspace = await self.repository.ensure_personal()
        return await self.get(UUID(workspace["id"]))

    async def list_workspaces(self):
        return await self.repository.list_workspaces()

    async def create_workspace(self, name: str):
        return await self.repository.create_workspace(name)

    async def rename_workspace(self, workspace_id: UUID, name: str):
        return await self.repository.rename_workspace(workspace_id, name)

    async def get(self, workspace_id: UUID):
        snapshot = await self.repository.snapshot(workspace_id)
        briefs = [await self.present(row) for row in snapshot["briefs"]]
        sources = snapshot["sources"]
        if sources and not await self.plans.allows("files"):
            sources = []
        return {
            "id": str(workspace_id),
            "name": snapshot["name"],
            "members": [
                {"userId": row["user_id"], "role": row["role"]} for row in snapshot["members"]
            ],
            "briefs": briefs,
            "sources": [
                {"id": row["id"], "name": row["name"], "text": row["text"]} for row in sources
            ],
        }

    async def save(self, workspace_id: UUID, payload: BriefDocument, version: int | None):
        document = payload.model_dump(mode="json", exclude_none=True)
        if version is None and document.get("templateName") not in (None, "", FREE_TEMPLATE):
            await self.repository.require_write_access(workspace_id)
            await self.plans.require("templates")
        # The save RPC enforces write access. Only uploads need a separate check
        # before storage is touched; metadata-only saves avoid that extra round trip.
        if any(not file.get("storagePath") for file in attachments(document)):
            await self.repository.require_write_access(
                workspace_id, payload.id if version is not None else None
            )
            new_files = [file for file in attachments(document) if not file.get("storagePath")]
            await self.plans.require(
                "briefImages" if all(file.get("kind") == "image" for file in new_files) else "files"
            )
        uploaded = []
        try:
            for file in attachments(document):
                if file.get("storagePath"):
                    self.files.check_path(file["storagePath"], workspace_id, payload.id)
                else:
                    path = await self.files.upload(file, workspace_id, payload.id)
                    uploaded.append(path)
                    file["storagePath"] = path
                file.pop("dataUrl", None)
            row = await self.repository.save_brief(workspace_id, payload.id, document, version)
        except Exception:
            await self.files.remove(uploaded)
            raise
        return await self.present(row)

    async def delete(self, workspace_id: UUID, brief_id: UUID, version: int):
        await self.repository.delete_brief(workspace_id, brief_id, version)

    async def add_source(self, workspace_id: UUID, source: SourceDocument):
        await self.plans.require("files")
        row = await self.repository.add_source(workspace_id, source.model_dump(mode="json"))
        return {"id": row["id"], "name": row["name"], "text": row["text"]}
