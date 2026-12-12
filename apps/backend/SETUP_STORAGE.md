# Account setup storage

Account setup now saves name, date of birth, profession, workspace name, and
completion time in the signed-in user's `public.profiles` row in Supabase PostgreSQL.
It uses the existing authentication flow, including development example.com accounts.

## Database migration

Apply [`supabase/migrations/202612110002_profile_setup.sql`](supabase/migrations/202612110002_profile_setup.sql)
once in Supabase SQL Editor, after the original profiles migration. Do not rerun it
if the columns already exist. It adds:

| Column | Purpose |
| --- | --- |
| `display_name` (existing) | User's name |
| `date_of_birth` | Birthday as a date, with no timezone |
| `professional_role` | Selected profession; grants no permissions |
| `workspace_name` | Name of the user's personal workspace |
| `onboarding_completed_at` | Server-recorded completion time |
| `updated_at` | Database-maintained update time |

The existing own-profile RLS policies stay enabled. Authenticated users receive
update rights only on the setup columns; they cannot update a profile's owner ID.
Database constraints reject future birthdays, unknown professions, empty workspace
names, and completion markers without all required fields. The migration preserves
existing profiles and auth accounts.

Inspect a saved profile in SQL Editor:

```sql
select u.email, p.display_name, p.date_of_birth, p.professional_role,
       p.workspace_name, p.onboarding_completed_at, p.updated_at
from public.profiles p
join auth.users u on u.id = p.id
where u.email = 'ayush@example.com';
```

SQL Editor has administrative access. Normal API access uses the authenticated
user's JWT and the public project key so RLS applies.

## Python API

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/v1/setup` | Load the signed-in user's saved setup |
| PATCH | `/api/v1/setup` | Save only supplied fields |
| POST | `/api/v1/setup/complete` | Validate and save all fields, then mark completion |

All endpoints require a bearer access token. The backend obtains the owner ID from
Supabase's verified user response. Request bodies cannot supply `user_id`, completion
timestamps, or arbitrary profile columns.

Example completion body:

```json
{
  "name": "Your name",
  "dob": "1995-05-12",
  "role": "Developer",
  "workspace": "Your studio"
}
```

The name and workspace are trimmed and limited to 80 characters. A profession must
match one of the UI's options. Birthdays cannot be in the future. Completion requires
all four fields, and repeated completion requests retain the original completion time.

Implementation is split into Pydantic schemas (`app/schemas/setup.py`), HTTP routes,
a setup service, and a profile repository. The repository uses PostgREST over HTTPS
with the public key and current user JWT. No admin key or PostgreSQL password is used
for normal profile operations. Responses are not cached, and errors omit submitted
private values and provider response details.

## Frontend behavior

The existing `apps/web/app/(set-up)` routes remain the entry points. Logic lives in
`apps/web/features/setup`:

- TanStack Query loads profiles under user-specific query keys and manages mutations.
- Zustand owns the in-progress form draft in memory, scoped to the authenticated user.
  Birthdays and setup drafts are not copied into localStorage or sessionStorage.
- Each Continue saves its field before navigating. A failed save keeps the current
  input and shows a retryable error. Refresh restores previously saved steps from the DB.
- Create workspace submits all fields and waits for successful completion before
  opening the completion screen. Merely visiting `/setup/complete` cannot mark setup done.
- Sign-in resumes the first incomplete step, or opens the dashboard when setup is complete.
- The dashboard workspace menu displays the saved workspace name.

The browser calls `/api/auth/setup` (GET/PATCH) and `/api/auth/complete-setup` (POST).
These Next.js handlers reuse HTTP-only auth cookies, refresh sessions when needed,
validate request origins, and forward requests to FastAPI. Tokens never enter Zustand.

Workspace name is account configuration. Briefs, source documents, member demos,
and collaboration storage have not been migrated by this feature.

## Verification

```powershell
uv run pytest
uv run ruff check .
uv run python -m scripts.check_setup_storage
```

The schema check is read-only. To verify actual writes in a development project:

```powershell
uv run python -m scripts.check_setup_storage --verify-write
```

This creates a uniquely named `setup-check-…@example.com` test account, saves synthetic
setup values, checks the PostgreSQL row using that user's JWT, and logs out the test
session. It does not modify an existing account, send email, or print tokens or keys.
It requires development test auth and a backend-only admin key to create the test user.

Frontend auth/setup browser tests run with `pnpm test:auth` from `apps/web` and use
an isolated mock backend. Live storage verification is separate from those tests.
