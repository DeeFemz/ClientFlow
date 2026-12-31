# ClientFlow authentication verification report

## Summary

The authentication implementation now uses Supabase SSR cookie sessions, protected-page checks, a Next.js 16 Proxy, auth callback handling, and server-side API checks. No frontend redesign or business-data migration was performed. The business APIs remain intentionally fail-closed when Supabase is configured.

**Database integration readiness: not ready to enable.** The app’s business records remain in a shared local JSON file; tenant-scoped PostgreSQL storage and business-table RLS do not exist. The profile/workspace migration is unexecuted and still requires privileged schema review and real RLS testing. Authentication code compiles and route behavior was smoke-tested without creating an account, but live Supabase flows remain unverified.

## What was inspected

- Browser/server Supabase clients, environment handling, SSR cookies and Next.js Proxy.
- Signup, login, confirmation callback, password recovery/reset, and sign-out.
- Dashboard, account, workspace and API route guards.
- Existing local JSON repository and business API boundaries.
- Offline business schema draft and `database/migrations/20261229_auth_workspace_foundation.sql`.
- Supabase environment variable names, `.env.local` ignore status, package versions and current auth documentation.

The local environment has non-empty Supabase URL and publishable-key settings. `.env.local` is ignored by Git. No service-role/secret key variable was present in the environment checked. The public REST API returned HTTP 404 for `profiles`, `workspaces`, and `workspace_memberships`; public API responses cannot determine whether these relations are absent or merely not exposed. No privileged schema inspection or SQL execution was available.

## Findings and fixes

1. **Session refresh on public auth pages was incomplete.** `/login`, `/register`, and `/forgot-password` were outside the Proxy matcher. Server-side auth checks could refresh a cookie without persisting it. The Proxy now refreshes auth-page sessions and redirects already-authenticated users from login/registration while preserving refreshed cookies.
2. **Password confirmation was missing.** Registration and password reset now require matching confirmation values.
3. **Callback and recovery flow are server-mediated.** The callback exchanges the one-time authorization code on the server. Recovery links use a dedicated recovery flow, require a valid current Supabase user before offering the reset form, and do not accept a client-supplied user ID.
4. **Supabase URL validation was tightened.** Only HTTPS remote URLs and HTTP localhost/127.0.0.1 development URLs are accepted; credential-bearing or query/fragment URLs are rejected.
5. **Return destinations are constrained.** Redirects accept same-origin paths only and reject login-loop and external destinations.
6. **Session checks use verified users.** Page guards, Proxy checks, and APIs use `auth.getUser()`, not client-provided user metadata or `getSession()` as proof.
7. **Shared business storage is not tenant-safe.** The three business APIs return `503` after a valid session until tenant-scoped storage is implemented. Anonymous requests return `401`. This behavior was preserved.
8. **Migration is only a proposal.** RLS and role rules are present in the SQL, but are not active until reviewed/applied and must be tested in a non-production project.

### Remaining security limitations

- No live account, email confirmation, recovery email, session refresh, or logout flow has been tested with Supabase.
- RLS behavior, role boundaries, and cross-workspace denial have not been tested against PostgreSQL.
- The SQL migration must be checked against the actual hosted schema and trigger history before use.
- Account profile details remain browser-local; profile persistence and workspace membership management are not implemented.
- Business data remains local and shared. Authenticated business APIs are intentionally unavailable until PostgreSQL storage and tenant isolation are ready.
- Supabase browser auth cookies are readable by browser JavaScript as required by the SSR browser client. Production must retain standard XSS protections and never ship a secret/service-role key.
- Full-project ESLint is not clean due to legacy diagnostics outside the auth change.

## Changes made

- Added the auth-page session refresh/redirect in `src/proxy.ts`.
- Tightened Supabase URL validation and added coverage for insecure schemes and embedded URL credentials in `tests/supabase-config.test.cjs`; retained password confirmation and redirect-safety tests in `tests/auth-validation.test.cjs`.
- Strengthened the unapplied migration with a partial unique index limiting each workspace to one owner and a check preventing owner memberships from being suspended.
- Added a step-by-step real-service procedure in `docs/auth-manual-test-guide.md`.
- Updated Supabase setup, database integration, environment, and README documentation.
- No migration was executed, no account was created, and no business JSON file or import proposal was modified by this verification task.

## Automated and local verification

- `npm run lint` (TypeScript): **passed**.
- `npm test`: **passed, 32 tests**.
- Production build (`npm run build`): **passed**; Next emitted two existing dynamic-filesystem tracing warnings from the local JSON store.
- Focused ESLint on auth implementation modules and route files: **passed**.
- Full-project `npm run lint:eslint`: **failed**, with 47 errors and 12 warnings, primarily existing CommonJS restrictions and React-effect/compiler diagnostics. The directly modified `workspace-chrome.tsx` also has existing effect-rule diagnostics; this was not broadened into an unrelated cleanup.
- Production HTTP smoke test without cookies/accounts: public login/registration/recovery pages returned `200`; dashboard/workspace/account redirected to login; records/settings/task-status APIs returned `401`; missing callback code redirected to an invalid-confirmation state.
- `git diff --check`: **passed**.
- Migration execution: **not run** (`psql` unavailable). Hosted schema/RLS checks: **not run**.

The route smoke test does not prove a signed-in session persists, that Supabase accepts credentials, or that email is delivered. The tests do not create fake users or claim live provider behavior.

## Supabase configuration

The checked local configuration includes non-empty `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The values were not printed. `.env.local` is Git-ignored; `.env.example` contains only empty variable placeholders. The implementation uses no service-role key.

In Supabase Authentication URL Configuration, manually set:

- Local Site URL: `http://localhost:3000`.
- Local Redirect URL: `http://localhost:3000/auth/callback*`.
- Each deployed origin: its own narrow `https://<host>/auth/callback*` redirect URL.

Enable email/password sign-up and configure confirmation and recovery email delivery. Full steps and UI checks are in [auth-manual-test-guide.md](auth-manual-test-guide.md) and [supabase-setup.md](supabase-setup.md).

## Database migration readiness

The proposed migration defines:

- Profiles referencing `auth.users`, with owner-only RLS.
- Workspaces with an immutable-to-client `owner_id`.
- Workspace memberships with a `(workspace_id, user_id)` primary key and user/status lookup index.
- A partial unique owner index and a constraint requiring owner memberships to stay active.
- Membership-scoped workspace reads, role-limited workspace edits, and owner-only deletes.
- Self-profile edits limited to name/avatar/phone columns.
- Membership policies that disallow self-role changes, owner role insertion/deletion/demotion, and admin escalation by non-owners.
- `SECURITY DEFINER` helpers with fixed empty search paths, schema-qualified table references, and restricted execute grants.

The database has not enforced or tested these policies yet. A signup that omits `workspace_name` still creates a profile but no workspace; the UI currently supplies it, but any future server-side signup path must validate it or provide a way to create a workspace. A user in that state receives no workspace access. Before running the migration, inspect existing relations, triggers, and migration history with privileged access. Apply only after review in a disposable development project, then test two users/two workspaces using the cases in the manual guide. Do not apply it to production as part of this verification.

## Manual tests still required

Use controlled mailboxes and a non-production Supabase project. Follow [auth-manual-test-guide.md](auth-manual-test-guide.md) to test:

1. Registration, validation, duplicate submission, and one pending user.
2. Confirmation email arrival and confirmation callback.
3. Invalid/expired confirmation links.
4. Valid and invalid login.
5. Session persistence through refresh and protected navigation.
6. Logout, browser Back, and rejected post-logout API requests.
7. Password recovery email and callback.
8. Password confirmation, reset, sign-in with the new password, and rejection of the old password.
9. After migration review in a disposable project: profile ownership, workspace membership, role permissions, and cross-workspace denial.

Do not use production customer data or apply the offline import SQL during these checks.

## Readiness decision

**Ready for the next authentication test stage; not ready to enable business database integration.** First complete real email/session tests and privileged migration review. Before private business data is connected, migrate the business tables, require verified membership for every server operation, implement RLS for every business table and relationship, and pass cross-workspace denial tests. Existing business JSON data remains untouched.
