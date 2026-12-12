# First step: workspace and brief storage

The dashboard now uses the authenticated FastAPI storage layer through its Next.js
API proxy. TanStack Query caches account/workspace-scoped server data, and Zustand
stores only temporary interface state. Old browser briefs are ignored and are not
uploaded or shown. No workspace content is written to localStorage or sessionStorage.
Invitations use unique links/codes; see [INVITATIONS.md](INVITATIONS.md).
AI generation and MCP integrations are not connected.

## Apply the database migration

1. In the same Supabase project configured in `backend/.env`, open **SQL Editor → New query**.
2. Copy **all** of `supabase/migrations/202612110003_workspace_storage.sql` and run it once.
   It expects the existing auth/profile migrations to have already been applied.
   Then run `supabase/migrations/202612110004_workspace_management.sql` once to enable
   manual workspace creation and renaming. Skip any migration already applied.
   For existing projects, also run `supabase/migrations/202612120001_workspace_file_policies.sql`.
   This repairs upload/delete policies that accidentally read `workspaces.name`
   instead of the storage object's path. It preserves the private bucket and all files.
3. In Table Editor check `workspaces`, `workspace_members`, `briefs`, `brief_versions`,
   and `workspace_sources`. Storage should contain a **private** `workspace-files` bucket.
4. Restart the backend if needed and open <http://127.0.0.1:8000/docs> to test the routes.

The SQL file creates tables and policies; it is not the database itself. Supabase Postgres
stores the records. Running this migration does not send email or import browser data.
No additional environment variables or Python dependencies are needed.

## Data ownership and design

- Each workspace has actual user memberships with owner/admin/editor/viewer roles.
  `POST /workspaces/current` lazily creates one personal workspace per authenticated user,
  using their saved setup workspace name. Repeat calls return the same workspace.
- Each brief belongs to exactly one workspace. Its validated JSON document stores the
  request, custom questions, answers keyed by stable question IDs, display member names,
  template and planning state. Workspace membership/version/source relationships use
  separate tables; flexible brief details use JSONB in this first version.
- `questions: []` stays intentionally blank; omitted questions stay omitted so the UI
  can still choose its defaults. `members` inside a brief are display names, granting
  no access. The workspace response's `members` contain real `userId`/`role` pairs.
- Updates and deletes require the current version. Database functions lock the brief,
  reject stale writes with 409, and atomically save a new version snapshot on updates.
  Deleting a brief deletes its stored version history as well.
- Normal requests use the publishable key plus the user's JWT. RLS checks membership;
  RPCs enforce write roles. The admin key is not used to read or write workspace data.
  Viewers can read; other accounts cannot access a workspace by guessing an ID.
- Image/audio bytes go to private Storage, with stable paths in the JSON document.
  Responses include signed preview URLs valid for one hour. Refresh the workspace to
  renew previews. Signed URLs and inline file bytes are not stored as brief content.

## API contract

All paths below start with `/api/v1`. Send `Authorization: Bearer <access_token>`.
In Swagger, obtain a development session using `POST /auth/verify-email` with a fresh
`name@example.com` address and token `123456`, then use **Authorize** with its access token.
This requires the existing development test mode; it sends no email.

| Method/path | Purpose | Success |
| --- | --- | --- |
| `POST /workspaces/current` | Ensure personal workspace and load snapshot | 200 |
| `GET /workspaces` | List accessible workspaces | 200 |
| `POST /workspaces` | Create `{name}` with owner membership | 201 |
| `PATCH /workspaces/{workspace_id}` | Rename `{name}` as owner/admin | 200 |
| `GET /workspaces/{workspace_id}` | Load workspace, real members, briefs and sources | 200 |
| `POST /workspaces/{workspace_id}/briefs` | Create a brief document | 201 |
| `PUT /workspaces/{workspace_id}/briefs/{brief_id}` | Save `{document, expectedVersion}` | 200 |
| `DELETE /workspaces/{workspace_id}/briefs/{brief_id}?version=2` | Delete matching version | 204 |
| `POST /workspaces/{workspace_id}/sources` | Save `{id, name, text}` | 201 |

Start by creating a UUID and submitting this body to the brief creation endpoint:

```json
{
  "id": "9b7ee394-36a7-471c-8bb4-b3e2757742d0",
  "title": "My first brief",
  "request": "",
  "category": "Website",
  "createdAt": "2026-12-11T12:00:00Z",
  "questions": [],
  "answers": {}
}
```

Use the returned document and version when saving. A question's answer is saved as
`answers[question.id]`; renaming its label or group does not change its ID. Remove the
associated answer when deleting a question. The server returns an incremented version.
After a 409, reload and reconcile edits before submitting again; do not blindly retry.

For a new attachment pass `id`, `kind`, `name`, `mimeType`, and a base64 `dataUrl` inside
`questions[].attachments[]`. On subsequent saves preserve its returned `storagePath`.
An existing attachment path must belong to that workspace **and that brief**.

Responses: 401 missing/expired session; 403 forbidden write; 404 invisible workspace or
missing brief; 409 conflicting version/duplicate ID; 413 oversized request; 422 invalid
content; 503 unavailable database/files. A missing migration returns 503 with
`detail.code = workspace_schema_missing`, without leaking provider credentials/errors.

## Limits and current boundaries

Workspace request bodies and brief JSON are capped at 20 MB. Files are limited to 1 MiB,
four per detail, with at most 2,800,000 data-URL characters per detail. Sources allow
500,000 UTF-8 bytes. A brief supports 200 questions, 400 answers and 20 display names.

Uploads are removed on a failed database save, on a best-effort basis. Removed attachment
bytes and deleted briefs' files are currently retained in private Storage; version
snapshots may still reference old files. A retention/garbage-collection job is needed
before production-scale uploads. A preview-signing error after a successful commit does
not undo the committed save; reload the workspace before retrying that save.

The snapshot endpoint currently loads all documents. Pagination, source edit/delete,
workspace deletion and invitation endpoints remain separate work. There is no real
AI generation in these storage endpoints and no automatic migration of local briefs.

## Frontend

Open the workspace menu at the bottom of the sidebar and choose **Create workspace**.
Enter a name; the workspace is created with you as owner and becomes active. Use the
same menu to switch workspaces. Its selection is kept in the URL for reloads; briefs
and sources always come from the database. Settings can rename the active workspace
and list its real account memberships. Brief contributor names do not grant access.

Manual, request and template creation await the server before navigating. Editors
retain drafts on failures; save dialogs cannot be dismissed while a write is pending.
Updates use the version the editor loaded, so a concurrent change returns a conflict.
Refreshing saved data explicitly discards unsaved changes. Mock member/activity feeds
and automatic demo AI generation have been removed. Existing local data is left
untouched as a backup but is never read by the workspace feature.

## Verification

From `apps/backend`, use the existing virtual environment:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\ruff.exe format --check .
```

Offline tests simulate Supabase responses to check API validation, version conflicts,
question/answer preservation, roles, isolation, upload cleanup and safe errors. They do
not execute Postgres policies.

After applying SQL, run the explicit live check against your **development** project:

```powershell
$env:BRIEFREADY_RUN_WORKSPACE_LIVE_TESTS = "1"
.\.venv\Scripts\python.exe -m pytest tests/test_workspace_live.py -q
Remove-Item Env:BRIEFREADY_RUN_WORKSPACE_LIVE_TESTS
```

It creates two random `@example.com` test accounts, checks real persistence, signed files,
stale versions and cross-account RLS, then removes its test files/accounts. It never
signs into or modifies your existing account. A missing migration fails preflight before
creating users. Storage behavior follows [Supabase's access-control documentation](https://supabase.com/docs/guides/storage/security/access-control).
