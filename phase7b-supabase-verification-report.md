# Phase 7B — Supabase verification status

**Status: blocked before database access. No migration or database test was run.**

## Environment inspection

- The local `.env.local` contains a Supabase project URL and publishable key, but those settings alone do not identify the project as disposable/staging or provide privileged migration/test access.
- No local `supabase/config.toml` is present.
- Supabase CLI and `psql` are unavailable. Docker is installed, but its Docker Desktop engine is not running.
- No approved staging database connection or project identity was available to this task. I did not query or mutate the configured remote project because its environment cannot be confirmed as non-production.

Therefore the following remain **unknown**, not passed or failed: whether either migration was applied; whether the expected tables exist; whether RLS is enabled/forced; whether functions and policies match the local SQL; and whether cross-workspace access is blocked in PostgreSQL.

## Migration order review

The local dependency order is:

1. `database/migrations/20261229_auth_workspace_foundation.sql` — profiles, workspaces, memberships, role helper, workspace creation RPC, and auth/workspace RLS.
2. `database/migrations/20261230_business_database_foundation.sql` — adds workspace invoice sequence, business settings/task statuses, business tables, constraints, triggers, grants, and per-table RLS policies. It depends on the first migration's `workspaces`, `workspace_memberships`, `set_updated_at()`, and `has_workspace_role(uuid,text[])`.
3. `database/tests/20261230_business_foundation_rls.test.sql` — disposable fixtures and pgTAP tests; it must run after both migrations.

Static inspection confirms the second migration declares its prerequisite and references functions/tables introduced by the first. This is a source review only; PostgreSQL did not parse or execute these files in this environment.

## Migration execution and database tests

**Not performed.** No database URL/privileged credential was used, no migration was applied, and no customer data was accessed. The pgTAP suite was not run, so there are no PostgreSQL or hosted RLS results to report.

The local pgTAP suite covers workspace creation/owner membership/default settings and statuses, owner/member/non-member reads and writes, cross-workspace select/insert/update/delete restrictions, same-workspace relationship enforcement, record creator enforcement, unauthenticated table access, and the role helper's fixed search path. It uses synthetic `example.test` accounts and rolls back its fixture transaction. Its actual compatibility with Supabase's hosted PostgreSQL/Auth schema remains to be verified.

## Application protection

- Business CRUD remains disabled for configured Supabase sessions: the records/settings/task-status endpoints do not select a JSON fallback in that configuration.
- The server guard verifies the Supabase user and checks requested workspace membership and role before returning the existing `503` that marks the unimplemented database repository.
- Unauthenticated smoke checks performed on the local production build returned `401` from `/api/workspaces`, `/api/records`, `/api/settings`, and `/api/task-statuses`; `/dashboard` redirected to login.
- Authenticated non-member API behavior has not been exercised against Supabase. It requires the workspace migration and a staging user session.

## Exact manual staging configuration and test steps

1. In Supabase Dashboard, create or identify a **disposable test project** with no customer data. Confirm the project name/ref and URL are staging/test, not production. Do not use the project currently in `.env.local` unless you have independently confirmed it is disposable.
2. In that project's **Project Settings → API**, configure its URL and publishable key in a local test `.env.local` (never share key values in chat). Do not add a service-role key to browser variables. Set Auth email redirects to the local test app callback if running signup tests. Create only synthetic test users.
3. In the staging project's **SQL Editor**, inspect `to_regclass('public.profiles')`, `to_regclass('public.workspaces')`, and `to_regclass('public.workspace_memberships')`, plus `supabase_migrations.schema_migrations` (if present). Inspect `pg_class.relrowsecurity` / `relforcerowsecurity`, `pg_policies`, and `pg_proc` before applying anything. If either migration is already recorded/applied, do not rerun it; reconcile the actual schema first.
4. On a clean disposable project only, apply the reviewed `20261229_auth_workspace_foundation.sql` first, then `20261230_business_database_foundation.sql`. Use Supabase CLI migrations or the SQL Editor. Stop on any error; do not make manual partial edits to the project to force the next migration through.
5. In **Database → Extensions**, enable pgTAP (`pgtap`, in schema `extensions`) if it is not already enabled. Run the entire `database/tests/20261230_business_foundation_rls.test.sql` against that same disposable project. It should report all planned assertions passing and roll back its synthetic test data. Save the actual output with the test record.
6. Confirm in SQL Editor that all business tables have both `relrowsecurity` and `relforcerowsecurity` true; enumerate policies and grants; verify `has_workspace_role` and `create_workspace` definitions/execute grants; confirm the first and second migrations in the migration history.
7. Create two additional synthetic authenticated users. Through their normal sessions/PostgREST, create separate workspaces as user A and user B, then add a synthetic member to workspace A using only an owner/admin-authorized membership path. Verify: A lists only A, B lists only B, the member has read-only role, and a user with no membership gets no records.
8. For each of the tables (settings, task statuses, clients, projects, tasks, invoices, invoice items, quotations, quotation items, payments, expenses, activities), try allowed reads and authorized writes, then repeat with the other workspace ID. Verify foreign-workspace selects return no rows, inserts/updates are denied, updates cannot change `workspace_id`, deletes affect zero rows/are denied, linked records cannot cross workspaces, and unauthorized roles cannot edit settings/statuses. Record real results; do not infer them from local tests.
9. From an unauthenticated browser, call the business APIs and confirm `401`. From an authenticated non-member session, call with a valid but unrelated `workspaceId` and confirm `403`. Confirm business APIs do not return data from `data/workspace.json`. Keep business CRUD disabled until all checks pass.

## Findings, fixes, blockers, and readiness

- No remote migration conflict or test failure could be discovered without safe staging access. No code change was made to migration history.
- Local application protections remain in place; business CRUD was not enabled.
- Blockers: confirmed disposable project access, actual schema/migration-history inspection, PostgreSQL execution, pgTAP execution, and authenticated two-workspace API tests.
- No production deployment, JSON import, Phase 5A SQL edit, or backup deletion occurred.

**Readiness: not verified and not safe to enable business API integration yet.** Proceed only after the staging steps above pass with captured database results, followed by review of any required corrective migration.

For the current Windows CLI setup path and staged commands, see [Phase 7C staging setup guide](phase7c-staging-setup-guide.md).
