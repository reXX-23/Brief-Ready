# Invitations by unique link or code

Run `supabase/migrations/202612120002_invitations.sql` in Supabase SQL Editor after
the existing workspace migrations and the file-policy repair. This session does not
automatically apply SQL to the hosted project. No extra migration is needed when
switching this application from email invitations to links/codes.

## Share and join

- Workspace owners/admins: **Settings → Members → Invite members**.
- Brief sharing: open the brief and choose **Share brief**.
- Select **Copy invitation link** or **Create invitation code**, a role, and expiry.
- Click **Create invitation**, then **Copy**, and share it manually.
- Recipients open **Workspace menu → Join with link or code**. Paste the link or
  code into the modal and explicitly accept. The address stays unchanged until success.
- Opening a shared link directly opens the same acceptance modal. Sign-in is available
  inside the modal without losing the invitation.
- After accepting a brief invitation, the recipient is taken to **Briefs**. Accepted
  briefs appear in the same table/cards as workspace briefs, with a Shared badge and
  their Viewer/Editor access. Search/sort and counts include shared briefs after reload.
  Opening one uses the normal dashboard detail route with its scoped guest endpoint;
  it never loads the sender's workspace. Viewers see grouped details, cards, preview,
  notes and file downloads without edit/add/delete/member controls. Omitted questions
  retain the default detail fields; intentionally empty question lists stay empty.
  Old `/shared-briefs/{id}` URLs redirect to the normal dashboard detail route.

Brief-only guests can access only the assigned brief and its files. They do not become
workspace members or gain access to sibling briefs, workspace sources, or workspace-wide membership endpoints.
Brief roles are editor/viewer. Only owners can invite workspace admins. Existing roles
are preserved when accepting rather than silently upgraded/downgraded.

## Brief members and counts

Run `supabase/migrations/202612120003_brief_people.sql` after the invitation migration.
The **Members** button shows actual workspace members and accepted brief guests, deduplicated
by account with the strongest applicable role. It is available in shared/view-only briefs too.
Only people who already have access to the brief can read its roster. The scoped function
returns display names, roles, and access scope; it does not expose email, birth date, or profession.
Counts measure access, not online presence. The roster refreshes when opened and every 30 seconds
while open. Without the migration, the UI shows an unavailable count rather than a fake zero.
Contributor names remain separately editable by permitted writers; they do not change access.

## Members, invitations, activity and leaving

Apply `supabase/migrations/202612120004_brief_activity_leave.sql` after the people migration.
The Members dialog has a two-slide carousel: **Members** and **Activity**. Switch using
the tabs, keyboard arrows, or a horizontal swipe. Inactive panels
are excluded from keyboard focus and screen readers. Owners/admins can choose **Invite member**
to open the same Share dialog. Brief guests cannot grant access to other accounts.

Activity uses actual version history, invitation creation/acceptance/revocation, and
membership-leave events, newest first, up to 100 events. It does not fabricate view or
download tracking. The new table stores leave events from the time this migration is applied.

Shared rows use the same black **Modify** dropdown as other briefs. Their menu contains
**View brief**, **Members & activity**, and **Leave brief**. Access-role labels remain in
the roster rather than under the table's Members count.

Leaving requires confirmation, removes only the signed-in caller's membership, and
does not delete a brief or anyone else's access. A brief guest loses access only to
that brief. Non-owner workspace members can **Leave workspace**, which removes workspace
access and any overlapping direct brief memberships there. Owners must transfer ownership
before leaving; the API rejects owner leave attempts. Returning requires a new invitation.
Cached private content is cleared when leaving succeeds; failures preserve the current list.

## Application environment

Invitation SMTP settings and email delivery are removed. Links/codes need no SMTP sender.
Existing Supabase authentication and email OTP sign-in continue to use their existing settings.
The optional Auth OTP template remains in `supabase/templates/sign-in-otp.html`.

The only invitation-specific setting is the frontend URL in `backend/.env`:

```dotenv
BRIEFREADY_APP_URL=http://localhost:3000
```

Use your public HTTPS frontend URL when deployed, then restart FastAPI.
Previously added `BRIEFREADY_SMTP_*` values are unused and may be removed from `.env`.

## Security

Each invitation gets a unique random token; codes have 16 random characters, grouped
in fours. The database stores only SHA-256 hashes. Creation responses show the raw
link/code once; list responses do not expose it. Links put the token in the URL fragment
so page requests/referrers do not carry it. Anyone with a valid invitation and a verified,
signed-in account may accept it once before it expires. Revoke lost or unwanted invitations.

Database functions enforce owner/admin authority, 30 creations per inviter per hour,
five acceptance attempts per signed-in user per 15 minutes, expiry, revocation, and atomic
membership creation/consumption. Invitations stop working if the inviter loses permission.
Revocation does not remove membership already accepted. Existing database email restrictions
on legacy invitations remain enforced; the application cannot create new email invitations.

Private file policies enforce the same brief permissions. Signed URLs last one hour.
Guest editor writes use brief-version checks; stale edits return 409 and retain the draft.

## Verification

Development: share a link/code, then accept it from another exact `@example.com` account
using existing development sign-in OTP `123456`. The invitation code is separate from
that six-digit sign-in code. Test mode is not available in production.

Offline: `.venv/Scripts/python.exe -m pytest -q`.
Hosted tests are opt-in after applying SQL: set `BRIEFREADY_RUN_WORKSPACE_LIVE_TESTS=1`,
then run `.venv/Scripts/python.exe -m pytest tests/test_workspace_live.py tests/test_invitation_live.py -q`.
