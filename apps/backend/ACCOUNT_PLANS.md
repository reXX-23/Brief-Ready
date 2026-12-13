# Free account restrictions

Apply `supabase/migrations/202612130002_account_plans.sql` to the configured
Supabase project, then deploy the backend and frontend together. Apply the existing
workspace migrations first. Apply the welcome-guide migration
`202612130001_workspace_welcome_brief.sql` and then
`202612130003_brief_limits.sql` after the account-plans migration.
Then apply `202612130004_free_preview.sql` to enable Free preview while keeping export locked.
The files in the repository do not apply themselves to the hosted database.

## Account policy

Every existing and new account starts on Free. Entitlements belong to the signed-in
account, not a workspace, browser, device, or localStorage value. Workspace roles
still apply: a plan never grants access to another account's private workspace.

| Feature | Free |
| --- | --- |
| Built-in AI planning and refinement | 2 prompts total; no automatic daily/monthly reset |
| Extra prompts | Claim 2 more once after exhaustion, for a lifetime total of 4 |
| Briefs | 5 saved briefs across all workspaces; the welcome guide does not count |
| Manual and MCP creation | Share the account's brief limit; no built-in AI prompts consumed |
| Manual and MCP editing | Unlimited edits to saved briefs; external assistant requests do not consume the built-in AI allowance |
| Templates | Fashion shopping app starter template, reusable |
| Tables, cards, search, sharing | Included |
| File uploads, file reads, file-based sources | Unavailable |
| Built-in preview | Included, including shared briefs the user has access to |
| Export | Unavailable |

The additional two prompts are an explicit, one-time claim. Reloading, switching
workspaces, repeated clicks, another session, or another device cannot grant another
bonus. Premium, Pro, and Team remain coming-soon offers, with no purchase or
self-upgrade endpoint. Plan assignment is privileged database administration only.

## Enforcement

`account_plans` is backfilled for existing Auth users and created by an Auth insert
trigger for future users. Users can read their own row but cannot update their plan,
allowance, usage, bonus flag, or introduction flag directly. Small RPCs expose only
the permitted introduction acknowledgement, bonus claim, and feature checks.

Built-in AI jobs reserve an account prompt before they can be resumed. The worker
rechecks authorization and reserves idempotently with the same job key before
calling the provider. A secret is generated and persisted with each queue entry;
only its hash is held in the database. It is never included in job responses.
Refunding a failed/cancelled request requires that private secret. Successful or
duplicate requests cannot be refunded simply by knowing the public job ID. Normal
process restarts preserve reservations through the existing SQLite queue; keep its
configured file on persistent storage. Refunds during a storage outage are best
effort, and an interrupted job can be retried with its original queue identity.

PostgreSQL row locking serializes allowance changes and the one-time bonus claim.
Brief insert/update triggers reject locked template applications and new attachment
references even through direct PostgREST RPC calls. Editing text on existing briefs
preserves old attachment references. A separate trigger rejects new sources.
Restrictive Storage policies deny direct private-file reads, uploads, and updates
for Free accounts, in addition to existing membership and brief-guest checks.
Existing files are retained; the backend stops issuing preview URLs and clears
embedded file URLs in returned documents for Free accounts. Previously issued
signed URLs expire on their existing schedule; changing plans does not revoke a
URL or file copy that was already delivered.

Preview is included on Free; shared preview links require existing brief access.
Export is a paid application action: feature checks and download handlers are gated. This does not attempt DRM over
editable text or prevent a user copying their own brief content or reading it
through the unlimited MCP interface. Only the one starter template is unlocked for
the template-application workflow; independently authored manual briefs remain free.

## First login and locked actions

The workspace step saves setup progress without completing onboarding. Its loader
leads to `/setup/plans`, where Free is selected and clickable. Continuing with Free
completes setup, opens the dashboard, and shows the existing welcome modal. No plan
introduction repeats after welcome. Refreshing or returning to an unfinished account
resumes plan selection; dashboard and settings routes require completed setup.
Premium, Pro, and Team stay disabled as coming-soon offers.

Brief limits are 5 for Free, 20 for Premium, and unlimited for Pro and Team. They
count retained briefs by their creator across all workspaces, including manual,
template, built-in AI drafts, and MCP creation. Deleting a brief frees a slot.
Invited/shared briefs created by someone else do not consume the recipient's slots.
Existing accounts above their cap retain their briefs and can keep editing or
deleting them, but cannot create another until below the cap. Database row locking
serializes creations per account; retries of an existing MCP create do not consume
another slot. Private workspace seeds mark welcome guides exempt; copying welcome
text through a normal create does not. The migration updates future welcome-guide
instructions without replacing existing guide edits.

Locked file, template, preview, export, brief-limit, and exhausted-prompt actions open the same
plan modal with an explanation. Failed/blocked requests keep the editor draft.
The prompt-limit modal offers the one-time bonus only when the database says it is
available. Claiming it updates the account cache; the user can retry their request.

## Verification

`scripts/check_account_plans.mjs` executes real migrations in isolated in-memory
PostgreSQL, with only Supabase's auth/storage primitives stubbed. It tests Free
defaults, account RLS, blocked self-upgrades, private reservations, duplicate
requests, authorized refunds, bonus idempotency, feature checks, template limits,
manual/MCP creation, account-wide brief limits, and direct Storage RLS. Use the optional temporary
PGlite runtime described in `WELCOME_BRIEF.md`, then run:

```powershell
node scripts/check_account_plans.mjs
```

Run `uv run pytest` for the backend suite. Existing opt-in storage/invitation live
tests explicitly grant file access only to their own randomly created test users;
they never upgrade real accounts. Browser coverage is in
`web/tests/auth/free-plan.spec.ts` and `web/tests/auth/plans.spec.ts`. The synthetic
browser backend deliberately uses paid fixtures for older file-enabled tests and
Free fixtures for names containing `free-plan`; production defaults are always Free.
