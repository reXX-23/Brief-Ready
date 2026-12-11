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

## Checks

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
