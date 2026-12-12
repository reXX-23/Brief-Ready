# Welcome brief

Apply `supabase/migrations/202612130001_workspace_welcome_brief.sql` in the
configured Supabase project's SQL Editor after the workspace storage and management
migrations. Apply it to each environment that should offer the welcome guide.
No frontend environment variables or backend API changes are needed for seeding.

The migration immediately adds **Welcome to BriefReady** to every existing
workspace that has not been seeded. An insert trigger does the same for future
personal and manually created workspaces. Personal workspaces are created when an
account first loads its workspace. Joining an existing workspace does not add a
second guide to that shared workspace.

Each copy is a normal brief with its own UUID, editable notes, groups, statuses,
and initial version history. The guide covers creation, planning, templates,
inline edits, groups, statuses, views, resizing, search, attachments, preview,
export, invitations, permissions, contributors, settings, and deletion. Workspace
permissions apply normally; there is no publicly shared global document.

`workspaces.welcome_brief_seeded_at` records the one-time seed independently of the
brief. Deleting the guide removes it for that workspace and its members and leaves
the marker intact. Signing in again, loading an empty workspace, or rerunning the
migration does not recreate it. Other workspaces retain their own copies. The
marker and initial brief/version are written in the same transaction, so a failed
insert can be retried without leaving a half-created guide. The seeding functions
are private trigger/migration internals with no authenticated RPC permission.

Future changes to the guide template apply to new copies. Existing copies keep
their edits and are not overwritten by rerunning the migration.

## Verification

Run `uv run pytest tests/test_welcome_brief.py tests/test_workspaces.py` for the
document contract and offline API checks. The existing opt-in
`tests/test_workspace_live.py` also checks first-login seeding, editing, deletion,
and isolation when pointed at an explicitly selected development Supabase project
with the migration applied. It does not run during normal offline tests.

`scripts/check_welcome_brief.mjs` runs the real SQL migrations in an isolated,
in-memory PostgreSQL runtime, with only Supabase's auth/storage primitives stubbed.
It checks backfill, new workspace seeding, repeated login, editable copies,
deletion, version history, RLS, private helper permissions, and transaction rollback.
It never uses production credentials or connects to a hosted database.

To run without adding a project dependency, install the optional test runtime in a
temporary directory and point the script at it (PowerShell, from `apps/backend`):

```powershell
$welcomeTestRuntime = Join-Path $env:TEMP 'briefready-welcome-sql-check'
npm.cmd install --prefix $welcomeTestRuntime --no-save --package-lock=false --ignore-scripts @electric-sql/pglite
$env:BRIEFREADY_PGLITE_PACKAGE = Join-Path $welcomeTestRuntime 'node_modules/@electric-sql/pglite'
node scripts/check_welcome_brief.mjs
```

The SQL checks use the repository's workspace tables, RLS, RPCs, and versioning.
They complement the opt-in Supabase checks; they do not verify the hosted Auth or
Storage services.
