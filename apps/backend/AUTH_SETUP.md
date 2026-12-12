# Email → OTP → signed in

BriefReady uses passwordless Supabase email OTP for new and returning users. An
optional development mode accepts `123456` for exact `@example.com` addresses without email.
Supabase owns auth users and sessions in PostgreSQL. FastAPI calls its HTTPS Auth API;
this stage does not need a database connection string or SQLAlchemy.

## Development testing without sending email

Set these in **apps/backend/.env**, keeping your existing project URL and public key:

```dotenv
BRIEFREADY_ENVIRONMENT=development
BRIEFREADY_AUTH_TEST_MODE=true
SUPABASE_SECRET_KEY=YOUR_SERVER_ONLY_SUPABASE_SECRET_KEY
```

Get the server secret from your Supabase project's **Settings → API Keys → Secret keys**.
A legacy `SUPABASE_SERVICE_ROLE_KEY` is supported instead. Do not put either admin
key in `apps/web/.env`, any `NEXT_PUBLIC_` variable, source code, or a chat message.
Keep the existing publishable key as well: it is used for normal user sessions.
`BRIEFREADY_SUPABASE_ADMIN_KEY` is also supported as an admin-key alias.

Restart the backend and open <http://localhost:3000/login>:

1. Enter `ayush@example.com` (or another exact `@example.com` address).
2. The OTP screen says **Enter your test code**. Enter **123456**.
3. On successful verification, Supabase creates or reuses that user in `auth.users`
   and issues a genuine session. No email or SMTP is involved.
4. If the profiles migration below is applied, its trigger creates `public.profiles` too.

The backend generates an admin link only after the test code is correct, then
exchanges the generated token with Supabase. It never fabricates user IDs or JWTs,
sets a user password, or returns an admin key to the browser. Existing test accounts
are reused. See [Supabase generate_link](https://supabase.com/docs/reference/python/auth-admin-generatelink).

This mode requires local requests and is rejected when `BRIEFREADY_ENVIRONMENT=production`.
Set `BRIEFREADY_AUTH_TEST_MODE=false` for normal email-only auth. Gmail and other real
addresses always use real emailed codes, even with test mode enabled. The test mode
creates actual records in the configured database; prefer a development Supabase project.
The auth flow creates the account and profile. Onboarding form values are stored by
the [account setup API](SETUP_STORAGE.md). Brief storage remains browser-local.

After testing, verify the saved records in Supabase SQL Editor:

```sql
select u.id, u.email, u.email_confirmed_at, p.id as profile_id
from auth.users u
left join public.profiles p on p.id = u.id
where u.email = 'ayush@example.com';
```

If the UI reports a missing admin key, configure the backend-only secret above and
restart. No actual database login can be completed until that key is present.

To run the same live database check from `apps/backend`:

```powershell
uv run python -m scripts.check_development_login
```

This creates/reuses `ayush@example.com`, verifies the session and matching profile
with Supabase, and logs out the check's session. It sends no email and prints no keys
or tokens. It requires the profiles migration to have been applied.

## Supabase dashboard setup

1. Enable the Email provider and allow new user signup in your Supabase project.
2. Set the email OTP length to **6 digits**. Configure an appropriate expiry.
3. In Authentication → Email Templates, update the **Magic Link** template to include
   the code instead of just a link. Include it in the **Confirm signup** template as
   well, so first-time users also receive a code:

   ```html
   <h2>Your BriefReady sign-in code</h2>
   <p>Enter this code to sign in: {{ .Token }}</p>
   ```

4. Configure custom SMTP to deliver email to real users. Supabase's built-in sender
   has development restrictions; check Auth logs, spam, and rate limits if delivery fails.

The same request creates a new user if necessary. Both signup and returning-user
codes are verified with `type: email`. See the official
[passwordless email guide](https://supabase.com/docs/guides/auth/auth-email-passwordless).

## Backend environment

Your `apps/backend/.env` must contain actual `NAME=value` pairs, not bare URLs or keys:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLIC_PUBLISHABLE_KEY
```

Replace the placeholders from Supabase project settings. Use a public publishable
key (or `SUPABASE_ANON_KEY` for a legacy anon key). Do not substitute a service role/secret
key for the publishable key. Admin keys belong in the separate development setting
above. Do not use a Gmail password or PostgreSQL password. The prefixed aliases
`BRIEFREADY_SUPABASE_URL` and `BRIEFREADY_SUPABASE_KEY` are also supported and take
priority. Restart the backend after editing `.env`.

## PostgreSQL setup

Run [`supabase/migrations/202612110001_auth_profiles.sql`](supabase/migrations/202612110001_auth_profiles.sql)
**once** in Supabase SQL Editor. It creates the profiles table, a trigger that adds
profiles for new auth users, and RLS policies for each user's own profile. It also
backfills existing users. Do not rerun if already applied. If a `public.profiles`
table already exists, reconcile its schema first; the migration never drops it.

Never manually insert users or OTPs into `auth.users`. Auth endpoints work independently
of the profile table, but automatic profile creation requires this migration. A broken
trigger can block new account creation, so test in a development project first.

Read-only verification queries for the SQL Editor:

```sql
select u.id, u.email, u.email_confirmed_at, p.display_name
from auth.users u
left join public.profiles p on p.id = u.id
order by u.created_at desc limit 10;

select relrowsecurity from pg_class
where oid = 'public.profiles'::regclass;

select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'profiles';
```

These are administrative inspection queries; SQL Editor bypasses RLS. Test actual
row access with two separate authenticated users when validating your live project.

## Start and test the backend

From `apps`:

```powershell
cd backend
uv sync --locked
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload
```

Open <http://127.0.0.1:8000/docs>:

1. `POST /api/v1/auth/request-code` with `{"email":"YOUR_REAL_ADDRESS@gmail.com"}`.
2. Read the email, then call `POST /api/v1/auth/verify-email` with
   `{"email":"YOUR_REAL_ADDRESS@gmail.com","token":"CODE_FROM_EMAIL"}`.
3. Click Authorize and paste the returned access token to call `/api/v1/auth/me`.
4. `/api/v1/auth/refresh` rotates a refresh token. Use the returned replacement.
5. `/api/v1/auth/logout` revokes the current refresh session. Existing access JWTs
   may remain valid until expiry.

A `202` code-request response is an acknowledgement, not a guarantee of delivery.
Wrong or expired OTPs fail verification. Supabase enforces OTP expiry, single use,
and rate limits; the frontend's resend cooldown is only a UX aid.

## Frontend connection

The Next.js server uses `BACKEND_API_URL=http://127.0.0.1:8000` in `apps/web/.env`.
No Supabase keys are needed in the frontend. Its same-origin `/api/auth/*` routes
keep access and refresh tokens in HTTP-only cookies and send only user data to
browser JavaScript. TanStack Query manages requests and session checks; Zustand
stores the pending email and resend cooldown in sessionStorage, never OTPs or tokens.

The flow is `/welcome` → `/login` (email) → `/otp` (code) → `/setup/name`.
Setup, dashboard, and settings use a client session gate. This gate is UI behavior;
FastAPI token checks and PostgreSQL RLS enforce authorization for protected data.
Name, birthday, profession, and workspace name persist through the account setup API.
Brief data still uses existing browser-local storage; it has not been migrated to
account-specific remote persistence.

## Verification and operations

```powershell
uv run pytest
uv run ruff check .
uv run ruff format --check .
```

Tests mock Supabase responses; they never create real accounts. Email delivery and
the SQL migration require live verification against your own project. Auth response
bodies are not cached. Submitted validation values and provider error bodies are
not echoed back. Do not log request bodies, cookies, authorization headers, or OTPs.
Configure gateway limits before public deployment. If CAPTCHA is enabled in Supabase,
its challenge must also be wired into the code-request flow before use.

- `503`: missing `.env` configuration, backend unavailable, or provider unavailable.
- `400`: invalid/expired OTP or an auth request Supabase could not complete.
- `401`: missing, invalid, or expired session.
- `422`: invalid email or code length.
- `429`: rate limit reached; wait before retrying.

The old password login/registration endpoints were replaced by `/request-code`.

## When example.com test mode is disabled

`ayush@example.com` is a placeholder address with no inbox for receiving the code.
Hosted Supabase has no built-in fixed-code email test setting. With BriefReady's
development adapter disabled, only actual issued OTPs can sign in.

For testing addresses without a real inbox, Supabase supports a local stack with
Mailpit: emails are captured locally, and users are stored in the local PostgreSQL
database. See [Test auth flows](https://supabase.com/docs/guides/auth/testing-auth-flows).
For a fixed-code account in your hosted development project, use the development
adapter documented at the top of this page.

Your screenshot's `429` is a separate rate-limit response. The built-in hosted
sender is limited to organization team addresses and a small project-wide email
quota. Configure custom SMTP in Supabase for normal user email delivery. The app
now distinguishes email-delivery limits and prevents immediate repeated attempts;
it does not bypass Supabase's quota.

To check connectivity without creating accounts or sending email:

```powershell
uv run python -m scripts.check_supabase
```

A `401`/`403` from the profile check means anonymous access was denied; it does not
prove the profile migration was applied. Inspect the table in SQL Editor or test
with a real authenticated user. Do not expose an admin key to frontend code.

## OAuth consent and MCP

The Next.js `/oauth/consent` UI reuses this backend's email/OTP session through
the existing HTTP-only cookie proxy. Supabase keys remain in this backend.

- `GET /api/v1/oauth/resource`: public MCP resource metadata and Supabase issuer.
- `GET /api/v1/oauth/identity`: validates an OAuth bearer token with Supabase and
  checks its user ID, issuer, audience, role, expiry, and client ID.
- `GET /api/v1/mcp/briefs`: paginated summaries of saved briefs visible under the
  requesting user's Supabase RLS. Optional `workspace_id`, `limit`, and `offset`.
- `GET /api/v1/mcp/briefs/{brief_id}`: checks `brief_access` with read permissions
  and retrieves the document through user-scoped RLS. Omits attachment download
  URLs and storage paths. An inaccessible or nonexistent brief returns HTTP 404.
- `GET /api/v1/oauth/authorizations/{authorization_id}`: gets Supabase consent
  details with the signed-in user's token.
- `POST /api/v1/oauth/authorizations/{authorization_id}/consent`: accepts exactly
  `{ "decision": "approve" }` or `{ "decision": "deny" }` and calls Supabase's
  consent method. Returns the provider's callback URL without constructing one.

All private OAuth endpoints require an existing bearer session and return
`Cache-Control: no-store`. Authorization IDs are opaque strings, not UUIDs.
The frontend keeps them in URLs through login and OTP; OTP success returns to
consent before onboarding. The web proxy refreshes expired sessions and enforces
same-origin mutations. Supabase validates authorization ownership, registered
callback URLs, PKCE, and token exchange.

For localhost, set `BRIEFREADY_APP_URL=http://localhost:3000`. In Supabase set
Site URL to that origin, OAuth authorization path to `/oauth/consent`, and enable
OAuth Server and dynamic registration (or register your client manually).
See [web MCP setup](../web/README.md#mcp-setup-fastapi-authentication) for Inspector
and isolated/live tests. Disable development test login before production.
