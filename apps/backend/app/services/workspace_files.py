import base64
import binascii
import re
from uuid import UUID, uuid4

import httpx
from fastapi import HTTPException

from app.schemas.workspace import MIMES

BUCKET = "workspace-files"


class WorkspaceFiles:
    def __init__(self, client: httpx.AsyncClient, project_url: str):
        self.client = client
        self.project_url = project_url.rstrip("/")

    @staticmethod
    def check_path(path: str, workspace_id: UUID, brief_id: UUID):
        prefix = f"{workspace_id}/{brief_id}/"
        try:
            identifier = path[len(prefix) :]
            if identifier.startswith("images/"):
                identifier = identifier.removeprefix("images/")
            if not path.startswith(prefix) or str(UUID(identifier)) != identifier:
                raise ValueError
        except ValueError:
            raise HTTPException(422, "Invalid attachment reference") from None

    async def upload(self, file: dict, workspace_id: UUID, brief_id: UUID):
        header, separator, encoded = file.get("dataUrl", "").partition(",")
        mime = file["mimeType"].split(";")[0].lower()
        expected = rf"data:{re.escape(mime)}(?:;codecs=[^;,]+)?;base64"
        if not separator or not re.fullmatch(expected, header):
            raise HTTPException(422, "Invalid attachment data")
        if mime not in MIMES[file["kind"]]:
            raise HTTPException(422, "Unsupported attachment type")
        try:
            content = base64.b64decode(encoded, validate=True)
        except (ValueError, binascii.Error):
            raise HTTPException(422, "Invalid attachment encoding") from None
        if not content or len(content) > 1_048_576:
            raise HTTPException(422, "Attachments must be smaller than 1 MiB")
        folder = "images/" if file["kind"] == "image" else ""
        path = f"{workspace_id}/{brief_id}/{folder}{uuid4()}"
        try:
            result = await self.client.post(
                f"object/{BUCKET}/{path}", content=content, headers={"Content-Type": mime}
            )
        except httpx.RequestError:
            raise HTTPException(503, "Attachment storage is unavailable") from None
        if not result.is_success:
            try:
                error = result.json()
            except ValueError:
                error = {}
            if isinstance(error, dict) and str(error.get("statusCode")) == "403":
                raise HTTPException(
                    503,
                    detail={
                        "code": "workspace_file_policy_denied",
                        "message": "Workspace attachment access is unavailable",
                    },
                )
            raise HTTPException(503, "Attachment could not be uploaded")
        return path

    async def sign(self, path: str):
        try:
            response = await self.client.post(
                f"object/sign/{BUCKET}/{path}", json={"expiresIn": 3600}
            )
            if not response.is_success:
                raise HTTPException(503, "Attachment preview is unavailable. Please reload")
            signed = response.json().get("signedURL")
            if not isinstance(signed, str) or not signed.startswith("/object/sign/"):
                raise HTTPException(502, "Invalid attachment preview response")
            return f"{self.project_url}/storage/v1{signed}"
        except (httpx.RequestError, ValueError):
            raise HTTPException(503, "Attachment preview is unavailable. Please reload") from None

    async def remove(self, paths: list[str]):
        if paths:
            try:
                await self.client.request("DELETE", f"object/{BUCKET}", json={"prefixes": paths})
            except httpx.RequestError:
                pass  # A failed cleanup never makes an inaccessible object public.
