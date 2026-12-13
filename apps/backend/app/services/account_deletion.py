"""Server-only hard deletion. Remove storage bytes before Auth/database records."""

from collections import defaultdict
from collections.abc import Awaitable, Callable
from uuid import UUID

import httpx
from fastapi import HTTPException


class AccountDeletion:
    def __init__(self, client: httpx.AsyncClient):
        self.client = client

    async def request(self, method: str, path: str, body: dict):
        try:
            response = await self.client.request(method, path, json=body)
        except httpx.RequestError:
            raise HTTPException(
                503, "Account deletion was interrupted. Please try again."
            ) from None
        if not response.is_success:
            raise HTTPException(
                503, "Account deletion could not finish. Please retry or contact support."
            )
        return response

    async def delete(
        self, user_id: UUID, purge_jobs: Callable[[list[str]], Awaitable[None]]
    ) -> None:
        owned: set[str] = set()
        for _ in range(20):
            response = await self.request(
                "POST", "rest/v1/rpc/account_deletion_manifest", {"p_user": str(user_id)}
            )
            try:
                manifest = response.json()
                workspaces, files = manifest["workspaceIds"], manifest["files"]
                if not isinstance(workspaces, list) or not isinstance(files, list):
                    raise ValueError
                owned.update(str(UUID(value)) for value in workspaces)
                buckets: dict[str, list[str]] = defaultdict(list)
                for file in files:
                    bucket, name = file["bucket"], file["name"]
                    if not isinstance(bucket, str) or not isinstance(name, str) or not name:
                        raise ValueError
                    if not bucket or "/" in bucket or bucket in {".", ".."}:
                        raise ValueError
                    buckets[bucket].append(name)
            except (ValueError, KeyError, TypeError, AttributeError):
                raise HTTPException(502, "Invalid account deletion manifest") from None
            if not files:
                await purge_jobs(sorted(owned))
                await self.request(
                    "DELETE", f"auth/v1/admin/users/{user_id}", {"should_soft_delete": False}
                )
                return
            for bucket, paths in buckets.items():
                await self.request("DELETE", f"storage/v1/object/{bucket}", {"prefixes": paths})
        raise HTTPException(
            409, "More files remain to be removed. Please retry account deletion to continue."
        )
