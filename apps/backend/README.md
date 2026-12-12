# BriefReady backend

FastAPI backend using Python 3.10+, Pydantic settings, and uv. It runs independently
of the JavaScript apps; root `pnpm dev` does not start this service.

For the one-time welcome guide in new and existing workspaces, see
[WELCOME_BRIEF.md](WELCOME_BRIEF.md).

For Free-plan limits, one-time bonus prompts, and the first-login plan introduction,
see [ACCOUNT_PLANS.md](ACCOUNT_PLANS.md).

## Local setup (PowerShell)

From the repository root:

```powershell
cd apps/backend
uv sync
Copy-Item .env.example .env
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Copy the example only on first setup so you do not overwrite existing settings.
`uv sync` creates `.venv` and installs dependencies from `uv.lock`. No manual
environment activation is required with `uv run`.

- Swagger UI: <http://127.0.0.1:8000/docs>
- ReDoc: <http://127.0.0.1:8000/redoc>
- OpenAPI: <http://127.0.0.1:8000/openapi.json>
- Liveness: <http://127.0.0.1:8000/api/v1/health>

The health response is `{"status":"ok"}`. It checks the API process only.

## Structure and conventions

```text
app/
  main.py                 # Application factory, middleware, ASGI entry point
  core/config.py          # Validated environment settings
  api/v1/router.py        # Versioned router composition
  api/v1/routes/health.py # HTTP endpoints grouped by feature
  schemas/health.py       # Typed response models
tests/                    # API and configuration checks
```

Keep routes focused on HTTP validation and responses. As features grow, put business
logic in `app/services/` and database access in `app/repositories/`, injecting them
with FastAPI `Depends`. Add those layers when there is logic to put in them.
Supabase Auth handles passwordless email OTP authentication. See [AUTH_SETUP.md](AUTH_SETUP.md)
for project configuration and [SETUP_STORAGE.md](SETUP_STORAGE.md) for persisted account
setup, its SQL migration, and verification commands.
See [WORKSPACE_STORAGE.md](WORKSPACE_STORAGE.md) for the first workspace/brief storage
milestone, its database migration, API contract, and optional live database checks.
See [MCP_WRITES.md](MCP_WRITES.md) for MCP draft creation, targeted edits, retry safety,
the required migration, and verification.

## Configuration

Settings load from `apps/backend/.env` regardless of the working directory.
Environment variables override the file. Names use the `BRIEFREADY_` prefix;
available options are shown in `.env.example`. CORS origins must be a JSON array
of exact browser origins. Local Next.js origins on port 3000 are allowed by default;
set your deployed frontend origin explicitly for production. Cookie credentials
are disabled. Environment selection is metadata; it does not change CORS or debug
automatically. Debug defaults to false.

## Checks

```powershell
uv run ruff check .
uv run ruff format --check .
uv run pytest
```

Commit `uv.lock` so other developers install the same resolved dependencies.
After changing dependencies in `pyproject.toml`, run `uv sync` and commit the updated lock.

## Production process

```powershell
uv sync --locked --no-dev
uv run --no-sync uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Supply production environment variables, set `BRIEFREADY_ENVIRONMENT=production`,
and run behind your deployment platform's HTTPS proxy and process manager.
Do not use `--reload` for production.

Patterns follow the official FastAPI guides for
[multiple-file applications](https://fastapi.tiangolo.com/tutorial/bigger-applications/)
and [environment settings](https://fastapi.tiangolo.com/advanced/settings/).
