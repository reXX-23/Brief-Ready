"""Durable local job queue. Tokens remain in memory and are refreshed by authenticated polling."""

import asyncio
import hashlib
import json
import logging
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

import httpx
from fastapi import HTTPException

from app.core.config import Settings
from app.repositories.workspaces import WorkspaceRepository
from app.services.account_plans import AccountPlans
from app.services.attachment_reader import read_attachments
from app.services.groq_planning import generate


class PlanningJobs:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.tasks: dict[str, asyncio.Task] = {}
        self.capacity = asyncio.Semaphore(2)
        Path(settings.planning_database).parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.execute("""create table if not exists planning_jobs (
                id text primary key, owner text not null, workspace text not null,
                brief text not null, fingerprint text unique not null, status text not null,
                payload text not null, result text, error text, created real not null,
                updated real not null, attempts integer not null default 0)""")
            columns = {row[1] for row in db.execute("pragma table_info(planning_jobs)")}
            if "reservation_secret" not in columns:
                db.execute("alter table planning_jobs add column reservation_secret text")
            for row in db.execute(
                "select id from planning_jobs where reservation_secret is null"
            ).fetchall():
                db.execute(
                    "update planning_jobs set reservation_secret=? where id=?",
                    (secrets.token_urlsafe(32), row[0]),
                )

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.settings.planning_database, timeout=5)
        db.row_factory = sqlite3.Row
        try:
            with db:
                yield db
        finally:
            db.close()

    def current(self, owner: str, workspace: str, brief: str, version: int):
        with self.connect() as db:
            rows = db.execute(
                "select * from planning_jobs where owner=? and workspace=? and brief=? "
                "order by created desc limit 20",
                (owner, workspace, brief),
            ).fetchall()
        return next(
            (dict(row) for row in rows if json.loads(row["payload"])["expectedVersion"] == version),
            None,
        )

    def get(self, identifier: str, owner: str, workspace: str, brief: str):
        with self.connect() as db:
            row = db.execute(
                "select * from planning_jobs where id=? and owner=? and workspace=? and brief=?",
                (identifier, owner, workspace, brief),
            ).fetchone()
        if row is None:
            raise HTTPException(404, "AI job not found")
        return dict(row)

    def enqueue(self, owner: str, workspace: str, brief: str, payload: dict):
        encoded = json.dumps(payload, sort_keys=True)
        fingerprint = hashlib.sha256(f"{owner}:{workspace}:{brief}:{encoded}".encode()).hexdigest()
        now = time.time()
        with self.connect() as db:
            db.execute("begin immediate")
            old = db.execute(
                "select * from planning_jobs where fingerprint=?", (fingerprint,)
            ).fetchone()
            if old and old["status"] not in ("failed", "cancelled"):
                return dict(old)
            recent = db.execute(
                "select count(*) from planning_jobs where owner=? and created>?", (owner, now - 600)
            ).fetchone()[0]
            if recent >= 20 or (old and old["attempts"] >= 3):
                raise HTTPException(429, "AI request limit reached. Wait before trying again.")
            if old:
                identifier = old["id"]
                db.execute(
                    "update planning_jobs set status='queued',error=null,updated=? where id=?",
                    (now, identifier),
                )
            else:
                identifier = str(uuid4())
                db.execute(
                    "insert into planning_jobs (id,owner,workspace,brief,fingerprint,status,"
                    "payload,created,updated,reservation_secret) "
                    "values (?,?,?,?,?,'queued',?,?,?,?)",
                    (
                        identifier,
                        owner,
                        workspace,
                        brief,
                        fingerprint,
                        encoded,
                        now,
                        now,
                        secrets.token_urlsafe(32),
                    ),
                )
        return self.get(identifier, owner, workspace, brief)

    @staticmethod
    def present(row):
        return {
            "id": row["id"],
            "status": row["status"],
            "error": row["error"],
            "result": {
                **json.loads(row["result"]),
                "baseVersion": json.loads(row["payload"])["expectedVersion"],
            }
            if row["result"]
            else None,
        }

    def resume(self, row: dict, token: str):
        identifier = row["id"]
        if row["status"] not in ("queued", "running") or identifier in self.tasks:
            return
        task = asyncio.create_task(self.run(identifier, token))
        self.tasks[identifier] = task
        task.add_done_callback(lambda _: self.tasks.pop(identifier, None))

    async def run(self, identifier: str, token: str):
        try:
            async with self.capacity:
                with self.connect() as db:
                    claimed = db.execute(
                        "update planning_jobs set status='running',updated=?,attempts=attempts+1 "
                        "where id=? and (status='queued' or (status='running' and updated<?))",
                        (time.time(), identifier, time.time() - 600),
                    ).rowcount
                    row = db.execute(
                        "select * from planning_jobs where id=?", (identifier,)
                    ).fetchone()
                if not claimed:
                    return
                # Repeat database authorization at execution time, using the user's RLS token.
                async with httpx.AsyncClient(
                    base_url=f"{str(self.settings.supabase_url).rstrip('/')}/rest/v1/",
                    headers={
                        "apikey": self.settings.supabase_key.get_secret_value(),
                        "Authorization": f"Bearer {token}",
                    },
                    timeout=20,
                ) as client:
                    repository = WorkspaceRepository(client)
                    from uuid import UUID

                    account = AccountPlans(repository)
                    key = f"planning:{identifier}"
                    try:
                        await repository.require_write_access(
                            UUID(row["workspace"]), UUID(row["brief"])
                        )
                        await account.reserve(key, row["reservation_secret"])
                        raw = json.loads(row["payload"])
                        if any(
                            q.get("attachments")
                            for q in raw.get("context", {}).get("questions", [])
                        ):
                            await account.require("files")
                        payload = await read_attachments(
                            self.settings,
                            raw,
                            UUID(row["workspace"]),
                            UUID(row["brief"]),
                            token,
                        )
                        result = await generate(self.settings, payload)
                    except Exception:
                        try:
                            await account.refund(key, row["reservation_secret"])
                        except Exception:
                            logging.getLogger(__name__).warning(
                                "Could not release a failed AI prompt reservation"
                            )
                        raise
                with self.connect() as db:
                    db.execute(
                        "update planning_jobs set status='ready',result=?,updated=? "
                        "where id=? and status='running'",
                        (json.dumps(result), time.time(), identifier),
                    )
        except asyncio.CancelledError:
            with self.connect() as db:
                db.execute(
                    "update planning_jobs set status='queued',updated=? "
                    "where id=? and status='running'",
                    (time.time(), identifier),
                )
            raise
        except Exception as error:
            message = (
                error.detail
                if isinstance(error, HTTPException) and isinstance(error.detail, str)
                else "AI generation failed. Your draft is safe; please retry."
            )
            with self.connect() as db:
                db.execute(
                    "update planning_jobs set status='failed',error=?,updated=? "
                    "where id=? and status='running'",
                    (message, time.time(), identifier),
                )

    def cancel(self, identifier: str):
        with self.connect() as db:
            changed = db.execute(
                "update planning_jobs set status='cancelled',updated=? "
                "where id=? and status in ('queued','running')",
                (time.time(), identifier),
            ).rowcount
        if changed and identifier in self.tasks:
            self.tasks[identifier].cancel()
        return bool(changed)

    async def close(self):
        tasks = list(self.tasks.values())
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)

    async def delete_account(self, owner: str, workspaces: list[str]):
        # Include collaborators' jobs in workspaces that are being deleted.
        placeholders = ",".join("?" for _ in workspaces)
        where = "owner=?" + (f" or workspace in ({placeholders})" if workspaces else "")
        params = [owner, *workspaces]
        with self.connect() as db:
            identifiers = [
                row[0] for row in db.execute(f"select id from planning_jobs where {where}", params)
            ]
        tasks = [self.tasks[identifier] for identifier in identifiers if identifier in self.tasks]
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        with self.connect() as db:
            db.execute("pragma secure_delete=on")
            db.execute(f"delete from planning_jobs where {where}", params)
