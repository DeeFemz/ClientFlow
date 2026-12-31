# Manual Supabase authentication test guide

These are real-service tests. Use a Supabase development project, not production, and use test mailboxes you control. No test accounts have been created by this project. The local automated test suite does not prove that Supabase email delivery or hosted authentication works.

## Before testing

1. In Supabase **Project Settings → API**, confirm the Project URL and publishable key are configured in the ignored `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never use a secret/service-role key in the browser or paste keys into source control.
2. In **Authentication → URL Configuration**, set the Site URL to the local origin, for example `http://localhost:3000`. Add `http://localhost:3000/auth/callback*` to Redirect URLs. Add `https://<your-deployed-host>/auth/callback*` for each deployed host. Supabase must allow exact origins/paths; use a narrow callback wildcard rather than a broad `*` host.
3. In **Authentication → Providers → Email**, enable email/password sign-up. Keep email confirmations enabled for this test.
4. In **Authentication → Email Templates**, confirm the signup confirmation and password recovery links use Supabase's verification URL and preserve the application `redirectTo` value. Configure SMTP in **Project Settings → Authentication/SMTP Settings** (Dashboard labels can vary by version) if the default mail service will not deliver to your test address.
5. Restart the Next.js dev server after changing `.env.local`. Do not unset Supabase variables in a production deployment.

## Registration and email confirmation

1. Open `/register`.
2. Submit a controlled test email, full name, workspace name, and a password of at least eight characters. Confirm the Terms and Privacy checkbox is required.
3. Try a malformed email, a short password, and two different password values. Each should be blocked with clear feedback and should not create an account.
4. Submit valid values. The UI should show a neutral “check your inbox” message. In Supabase **Authentication → Users**, verify there is one pending user; submit registration again and confirm no second user/workspace appears.
5. Open the received confirmation message and follow the link. It should return to the same ClientFlow origin through `/auth/callback`, complete the code exchange, and continue to `/dashboard`.
6. If the link is expired or has already been used, the app should show a helpful invalid/expired confirmation message. Do not copy confirmation tokens into chat or logs.

## Login, persistence, route guards, and logout

1. Sign in at `/login` with the confirmed test account. Incorrect credentials should display an error without navigating.
2. Refresh `/dashboard`, then open `/workspace/tasks` and `/account/profile`. A signed-in session should survive refresh and allow the pages to render.
3. Open a private/incognito browser with no session. Request `/dashboard`, `/workspace/tasks`, and `/account/profile`: each should redirect to `/login` and preserve the intended destination in `next`.
4. From the private browser, call `/api/records`, `/api/settings`, and `/api/task-statuses`. Each should return HTTP 401 with an authentication-required response. Do not expect authenticated business API calls to work yet: with Supabase configured, they intentionally return HTTP 503 until tenant-scoped database storage is deployed.
5. In the signed-in browser, use the profile menu’s **Sign out** action. It should clear the local Supabase session and redirect to `/login`. Then request `/dashboard` directly and use browser Back; the server must redirect again, and the protected API requests must return 401.

## Password recovery and reset

1. Sign out and open `/forgot-password`.
2. Request a reset for the controlled test mailbox. The response is deliberately generic whether or not an account exists.
3. Follow the email link. It should return through `/auth/callback?flow=recovery`, then show the password reset form.
4. Enter mismatched new passwords and confirm the UI rejects them. Then enter matching new passwords meeting the configured Supabase password policy.
5. After a successful reset, the current local session should be cleared and the app should ask you to sign in again. Sign in with the new password; verify the old password is rejected.
6. An expired/used reset link should show a helpful error. Visiting `/forgot-password?recovery=1` without a valid recovery session must not permit a password update.

## Workspace and database checks

The foundation migration is only a proposal and has not been applied. Do not run it in production from this guide. Before any database test, inspect the hosted schema and migration history with privileged access, review the SQL, and apply it only to a disposable development project.

After review and application in that development project, create two controlled test users and two separate workspaces. Verify:

- Each user can select only their own profile and membership rows; a suspended membership must not grant workspace access.
- Members cannot select an unrelated workspace or its membership rows.
- Members cannot add or change membership roles.
- An admin may add a member/manager but cannot grant admin or owner.
- An admin cannot change another admin; an owner may manage non-owner roles.
- No user can insert or delete an owner membership, modify their own role, or remove/demote the owner.
- A user who changes a workspace ID in a request still cannot read or modify another workspace's records.

The final cross-workspace business-data test is not currently runnable: business tables and their RLS have not been implemented. Keep the existing local JSON file unchanged and do not apply the offline import proposal.
