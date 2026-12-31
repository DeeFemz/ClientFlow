# Database integration status

## Running application

The Next.js records and settings routes continue to call `src/lib/business-store.cjs`. That module reads and writes the local JSON workspace. The business UI, reports, activity and notifications continue to use the existing data flow.

## Offline preparation

`scripts/migration-model.ts` maps the local workspace into the business tables described by the draft schema. `scripts/import-plan.ts` validates that representation and constructs a proposed data-import script. `scripts/prepare-import.ts` writes the proposal and report to a new local directory.

The proposal preserves record IDs and uses integer minor-unit amounts. It does not change the live data source. The generated SQL is unverified on PostgreSQL.

## Hosted integration

The authentication forms connect to Supabase Auth using the public project URL and publishable key. SSR cookie sessions, verified-user page checks, API session checks, and an early Next.js Proxy check are in place. There is no hosted business-data connection or migration active. The existing business schema remains an offline draft.

The proposed [`20261229_auth_workspace_foundation.sql`](../database/migrations/20261229_auth_workspace_foundation.sql) adds profiles, workspaces, memberships and RLS policies. It has not been applied or tested against PostgreSQL. The public REST API returned 404 for the proposed table endpoints; privileged schema inspection is still required before running the migration.

Dashboard, workspace and account pages are protected when Supabase is configured. Business APIs independently check the session and currently return `503` for authenticated requests, because their existing local JSON store is shared and has no tenant isolation. The profile interface is still browser-local. The workspace foundation does not make the current business data multi-tenant; a separate hosted business schema, per-operation membership checks, RLS policies and data migration are required before enabling those APIs.

The database-foundation implementation is now prepared in [`20261230_business_database_foundation.sql`](../database/migrations/20261230_business_database_foundation.sql), after the auth/workspace prerequisite migration. It adds workspace settings and task statuses, normalized business tables, same-workspace foreign keys, role-based RLS, and workspace list/create API endpoints. The new tables are not connected to the business repository; the records/settings/task-status APIs still fail closed for configured Supabase users and continue to use local JSON only in the existing unconfigured development demo.

The migration has not been run against PostgreSQL or Supabase. Run the SQL pgTAP suite in `database/tests/20261230_business_foundation_rls.test.sql` against a disposable project after applying both migrations. The Phase 5A offline import proposal remains unmodified and must not be used with this schema until its compatibility is separately reviewed; no JSON records have been imported.

See the [Phase 7B verification report](../phase7b-supabase-verification-report.md) for the current environment blocker and exact staging validation steps.
