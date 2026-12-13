# BriefReady mobile

## Local email and OTP sign-in

For the deployed backend, use this in `apps/mobile/.env`:

```dotenv
EXPO_PUBLIC_API_URL=https://brief-ready-taxu.onrender.com
```

The app accepts either an origin or a full `/api/v1` base URL. Restart Expo after
changing this value. A deployed API does not require the phone and computer to
share Wi-Fi; the Wi-Fi instructions below apply to local development.

The app calls the FastAPI backend directly. TanStack Query manages requests and
account queries; Zustand holds the active session and pending sign-in email.
Only the refresh token is persisted, using Expo SecureStore on Android and iOS.
Access tokens and OTP codes are kept in memory. Browser testing uses sessionStorage.

1. Start the backend from `apps/backend`:

   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```

2. In `apps/mobile/.env`, set your computer's Wi-Fi IPv4 address:

   ```dotenv
   EXPO_PUBLIC_API_URL=http://192.168.1.112:8000/api/v1
   ```

   The phone and computer must be on the same Wi-Fi. `localhost` on a physical
   phone refers to the phone. Use `http://10.0.2.2:8000/api/v1` for an Android
   emulator or `http://localhost:8000/api/v1` for an iOS simulator.
   With no override, development builds derive the computer's address from Metro.
   Set an HTTPS API URL for release builds.

3. Start Expo from `apps/mobile`, or restart it after changing `.env`:

   ```powershell
   pnpm start --clear --lan
   ```

   Expo Go includes SecureStore. Rebuild an existing custom development client
   after adding this native dependency.

4. Choose **Continue with email**, enter your email, then enter the six-digit
   code sent by Supabase. Resend has a cooldown and respects the backend's rate
   limits. Google and Apple remain disabled.

The backend must have its Supabase Auth settings and profile migrations configured.
No Supabase keys belong in the mobile app. Check backend readiness at
`http://192.168.1.112:8000/api/v1/health`.

Backend `example.com` development test sign-in is restricted to loopback requests.
Its `123456` code is not a universal OTP and will not work from a physical phone
over Wi-Fi. Use a real email address on the phone.

After verification, the app loads the account's setup status. Returning users go
to their dashboard; new users complete setup through the authenticated backend.
Each setup step saves its own field using `PATCH /api/v1/setup` before advancing.
Zustand holds the current form draft, while TanStack Query owns the server profile,
request status, and account-specific query cache. Background refetches preserve
unsaved edits. Reopening setup resumes at the first unfinished step. The final
screen calls `POST /api/v1/setup/complete`; errors keep the draft available for retry.
The refresh token is rotated on launch and before expiry. Invalid sessions return
to sign-in, and sign-out revokes the backend session and removes the local token.
Local briefs, sources, and onboarding state are stored separately for each user.
Legacy unscoped offline data is preserved in its original storage keys.

## Verification

```powershell
pnpm check-auth
pnpm check-types
```

`check-auth` exercises the actual auth/session and workspace modules with controlled
native and network adapters. It checks refresh-token rotation, expired and revoked
sessions, simultaneous refresh requests, logout races, request retry behavior,
rate limits, secure-storage errors, and account data isolation.
