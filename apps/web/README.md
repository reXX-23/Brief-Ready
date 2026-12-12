# BriefReady web

Next.js frontend. Authentication follows **email → six-digit OTP → setup**.
There are no password fields. Optional backend development mode supports
`ayush@example.com` + `123456` without sending email; it stores a real Supabase account.
See [development test setup](../backend/AUTH_SETUP.md#development-testing-without-sending-email)
for the backend-only admin key and environment flags.

## Local startup

Run FastAPI from `apps/backend` first:

```powershell
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload
```

In a second terminal, from `apps/web`:

```powershell
pnpm dev
```

Open <http://localhost:3000/welcome>, continue with email, and enter the emailed code.
Configure `apps/backend/.env` with your Supabase project URL and public key. See
[backend auth setup](../backend/AUTH_SETUP.md) for database SQL and dashboard steps.
Supabase's Magic Link and Confirm signup email templates must include `{{ .Token }}`;
configure a six-digit OTP. Custom SMTP may be needed to deliver to real users.

The Next.js server connects to FastAPI at `http://127.0.0.1:8000` by default. To change
it, add `BACKEND_API_URL` to `apps/web/.env` using [.env.example](.env.example).
Restart Next.js after changing it. This is a server-only variable; do not prefix
it with `NEXT_PUBLIC_`. No Supabase keys belong in the frontend environment.

## Auth architecture

- `app/(auth)` contains the existing route entry points: `/welcome`, `/login`, `/otp`.
- `app/components/auth` contains the email and OTP forms, pending states, errors,
  accessible code entry, and resend cooldown.
- `app/providers.tsx` installs a TanStack Query client and the Zustand provider.
- `features/auth/hooks.ts` owns code requests, verification, session queries, and logout.
- `features/auth/auth-store.ts` holds only UI state. Pending email and resend timing
  and the development test-mode indicator survive a reload in tab-local sessionStorage.
  OTPs and tokens are never stored there.
- `app/api/auth/[action]/route.ts` forwards auth requests to FastAPI on the server.
  Access and refresh tokens stay in HTTP-only, SameSite=Lax cookies, scoped to
  `/api/auth`, with Secure enabled in production. Browser responses contain user data
  without tokens. Cookies and auth responses are not cached.
- `/api/auth/me` validates the session through FastAPI and refreshes expired access
  tokens using the refresh cookie. TanStack Query deduplicates checks and checks
  again on window focus and every minute while a protected screen is mounted.
- Setup, dashboard, and settings use a client session gate. Backend bearer-token
  checks and Supabase RLS remain responsible for actual data authorization.
- The workspace menu's logout action revokes the refresh session and clears cookies
  and cached user data. A transport failure keeps the current UI session so logout
  can be retried. Issued access JWTs may remain valid until expiry.

The same OTP flow signs in returning users and creates new users. Verification
resumes the first incomplete setup step or opens the dashboard for completed accounts.
Setup uses TanStack Query for loading/saving and a per-user Zustand draft store.
Each step saves to Supabase before continuing; refresh restores saved progress.
See [account setup storage](../backend/SETUP_STORAGE.md) for its SQL migration and API.
Existing briefs remain browser-local; their persistence has not been migrated.
Google and Apple OAuth are not configured.

## MCP setup (FastAPI authentication)

`http://localhost:3000/api/mcp` implements stateless MCP Streamable HTTP with
the official TypeScript SDK. Its read-only tools are:

- `whoami`: returns `{ user_id }`.
- `list_briefs`: lists saved brief summaries visible to the signed-in user.
  Optional inputs: `workspace_id`, `limit` (1–100, default 20), and `offset`.
  Pass the returned `next_offset` to fetch the next page; null means the final page.
- `read_brief`: accepts `brief_id` from the list and returns the saved document,
  workspace ID, and version. Includes questions, answers, and attachment metadata;
  it does not issue signed attachment download URLs or download attached files.

Every request validates its bearer token through FastAPI at
`GET /api/v1/oauth/identity`, which calls Supabase's user endpoint before checking
issuer, audience, expiry, user ID, role, and the OAuth `client_id`. Website session
cookies cannot authenticate MCP requests. No Supabase keys are needed in Next.js.

Discovery is served at `/.well-known/oauth-protected-resource/api/mcp` (also at
the root well-known path). FastAPI supplies the Supabase issuer from its existing
environment. Missing/invalid tokens receive HTTP 401 with a `WWW-Authenticate`
challenge pointing to discovery. Backend outages return HTTP 503.

Keep `BRIEFREADY_APP_URL=http://localhost:3000` in the backend for local testing;
use the exact public HTTPS website origin in production. It controls the canonical
MCP resource URL and the accepted Host/Origin. Local Inspector origins on port
6274 are allowed during development. Run both servers as described above, then:

```powershell
npx.cmd @modelcontextprotocol/inspector
```

Choose Streamable HTTP and connect to `http://localhost:3000/api/mcp`.
OAuth tokens currently use Supabase's `authenticated` audience; ordinary login
tokens are rejected because an OAuth `client_id` is required. Brief tools forward
the requesting user's token to `/api/v1/mcp/briefs`. FastAPI and Supabase RLS permit
workspace members and explicit brief guests; `read_brief` also checks the existing
`brief_access` function. Missing and inaccessible briefs return the same error.
Access is checked on each call, so leaving a workspace or revoking a share takes
effect on the next call. No admin key is used for tool execution.

To connect locally from Claude Code, with frontend port 3000 and FastAPI port 8000
running, register once and start Claude in the same project directory:

```powershell
claude mcp add --transport http briefready http://localhost:3000/api/mcp
claude
```

Run `/mcp`, select BriefReady and authenticate, then complete login/OTP and Allow.
Ask: "Use BriefReady to list my briefs, then read and summarize the first brief."
If BriefReady is already registered, use `/mcp` to reconnect to refresh its tools.
Only saved briefs accessible to the account you authorize will appear. If there
are none, create and save a brief in BriefReady first. Claude's web custom connector
requires a public HTTPS endpoint; these localhost instructions use Claude Code.

`/oauth/consent` shows the requesting app, return address, requested permissions,
and Allow/Deny. `/api/auth/oauth/authorizations/[id]` checks and refreshes the
existing HTTP-only login session, then forwards the user's token to FastAPI.
FastAPI uses the Supabase authorization-details and consent HTTP methods (the
REST equivalents of `getAuthorizationDetails`, `approveAuthorization`, and
`denyAuthorization`). Both decisions follow the provider's returned URL.
Previously approved requests can return a provider redirect immediately.

Anonymous users go to `/login?authorization_id=...`, then `/otp` with the same
ID. After verification they return to consent. Reloads, resend, and switching
email keep the request ID. Return destinations are reconstructed from validated
IDs; no arbitrary login redirect URL is accepted. A regular sign-in still opens
setup or the dashboard as before. Invalid/expired authorization requests show an
error; cross-origin consent mutations are rejected.

In Supabase Authentication, enable OAuth Server, set the Site URL to
`http://localhost:3000`, set the authorization path to `/oauth/consent`, and enable
dynamic registration (or manually register your MCP client and its exact callback
URI). Production needs the deployed HTTPS Site URL and matching backend
`BRIEFREADY_APP_URL`. Supabase's Site URL also controls other auth redirects.

Run isolated checks with `pnpm exec playwright test oauth.spec.ts mcp.spec.ts auth.spec.ts`
and `.\.venv\Scripts\python.exe -m pytest tests/test_oauth.py tests/test_auth.py -q`
from the backend. They use synthetic provider responses.

Backend brief permission contracts run with `python -m pytest tests/test_mcp.py -q`.
For an explicit live development-project check, set
`$env:BRIEFREADY_RUN_WORKSPACE_LIVE_TESTS='1'` and run
`python -m pytest tests/test_mcp_live.py -q` from the backend. It creates three
temporary users and two briefs, verifies private/workspace/guest isolation and
revoked access against actual Supabase RLS, then removes its test resources.

Optional live checks, with both real local servers running and backend development
test login configured, use Supabase PKCE and invoke the installed Inspector CLI:

```powershell
npx.cmd @modelcontextprotocol/inspector --help
$env:BRIEFREADY_LIVE_OAUTH_TEST='1'
pnpm exec playwright test --config playwright.live.config.ts
```

The live test signs in as `ayush@example.com`, registers temporary OAuth clients,
and prints their public IDs for cleanup in Supabase OAuth Apps. It verifies live
approval, token exchange, Inspector `whoami`, and denial without an authorization
code. Tokens are kept in memory; traces and video are disabled. It looks for the
Inspector launcher in the Windows npx cache; set `MCP_INSPECTOR_ENTRY` to an
installed Inspector `cli/build/cli.js` path if needed. These checks are explicitly
opt-in and are separate from the ordinary auth test suite.

## Web checks

```powershell
pnpm exec tsc --noEmit
pnpm lint
pnpm build
pnpm exec playwright install chromium
pnpm test:auth
```

Auth browser tests start an isolated Next.js instance on `127.0.0.1:3100` and a
synthetic backend on `127.0.0.1:18080`. They use `.next-auth-tests` for build output
and separate browser contexts. They never send real emails, contact Supabase, or
modify the user's browser storage. Tests cover failed requests, invalid OTPs,
successful verification, session restoration/rotation, logout, cross-origin mutation
rejection, and mobile layout. Live email delivery still needs your configured project.
