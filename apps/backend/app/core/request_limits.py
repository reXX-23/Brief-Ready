"""Bound workspace JSON before FastAPI parses inline file uploads."""

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

MAX_WORKSPACE_BODY = 20_000_000


class WorkspaceBodyLimit:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        if (
            scope["type"] != "http"
            or not scope["path"].startswith(
                (
                    "/api/v1/workspaces",
                    "/api/v1/shared-briefs",
                    "/api/v1/invitations",
                    "/api/v1/mcp",
                )
            )
            or scope["method"] not in {"POST", "PUT", "PATCH"}
        ):
            await self.app(scope, receive, send)
            return

        async def reject():
            response = JSONResponse(
                {"detail": "Workspace request must be smaller than 20 MB"},
                status_code=413,
                headers={"Cache-Control": "no-store", "Pragma": "no-cache"},
            )
            await response(scope, receive, send)

        length = dict(scope.get("headers", [])).get(b"content-length", b"")
        if length.isdigit() and int(length) > MAX_WORKSPACE_BODY:
            await reject()
            return
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > MAX_WORKSPACE_BODY:
                await reject()
                return
            body.extend(chunk)
            if not message.get("more_body", False):
                break

        buffered: Message | None = {"type": "http.request", "body": bytes(body)}

        async def replay():
            nonlocal buffered
            if buffered is not None:
                result, buffered = buffered, None
                return result
            return await receive()

        await self.app(scope, replay, send)
