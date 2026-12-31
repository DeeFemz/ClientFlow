# Phase 7 — Supabase database foundation

**Status: implementation prepared; not applied to any database. Not ready to enable business-record APIs or production data.**

## Summary

ClientFlow still reads and writes its existing business data through `src/lib/business-store.cjs`; that JSON store and the existing UI were not changed. The new database schema and workspace authorization path are prepared, and authenticated workspace list/create endpoints use Supabase's user-scoped server client. Existing business record, settings, and task-status APIs remain fail-closed when Supabase is configured. No records were imported and no production deployment occurred.

The current environment has no Supabase CLI or `psql`; Docker is installed but its local engine is not running. Therefore PostgreSQL syntax, migration execution, hosted RLS, and actual two-workspace isolation remain unverified. The migration must be reviewed and tested in a disposable Supabase project before it is applied anywhere.

## Architecture reviewed

- The business integration audit at `supabase-business-integration-report.md`.
- `docs/database-integration.md`, `docs/supabase-setup.md`, and the unchanged `database/business-schema.draft.sql`.
- Supabase SSR clients, verified-user auth checks, existing auth/workspace migration, Proxy, and protected page/API behavior.
- `business-store.cjs`, `business-repository.cjs`, the existing business API routes, and the offline migration/snapshot model.

The app's records, settings, task statuses, and activities remain in one local JSON file. With Supabase unconfigured in local development, the existing demo continues to use that store; with Supabase configured, the business APIs do not fall back to it. The report's migration proposal and schema draft are offline-only. No repository adapter now reads hosted business tables.

## Schema and migrations

Added `database/migrations/20261230_business_database_foundation.sql`. It requires `20261229_auth_workspace_foundation.sql` to be reviewed and applied first. It does not modify or execute that prerequisite.

The schema uses the existing `profiles`, `workspaces`, and `workspace_memberships` tables from the prerequisite migration, then adds:

- `business_settings` and per-workspace `business_task_statuses`.
- `clients`, `projects`, `tasks`, `invoices`, `invoice_items`, `quotations`, `quotation_items`, `payments`, `expenses`, and `activities`.
- A workspace invoice sequence, checks for amounts, tax, progress, status/priority fields, and bounded business settings.
- Created/updated timestamps, `created_by` identity for business records, and `legacy_data` columns where the offline preparation model expects them.
- Indexes for workspace-scoped lookups, dates, and record relationships.
- Default settings and four default task statuses for each existing/new workspace.

All business rows carry a non-null `workspace_id`. Composite foreign keys include that workspace ID, preventing records from linking to a client/project/invoice/item in another workspace even if a caller knows its UUID. A trigger prevents moving a row to a different workspace and fixes the record creator to the verified auth identity. Item positions, invoice references, and payment references are constrained within their business scope.

The prepared schema is not yet a safe target for the Phase 5A import SQL. The offline workspace row shape does not include auth-owned workspace fields, and the importer compares complete rows. The generated SQL was left untouched as requested; a separate compatibility review is required before any import.

## Authorization and RLS

Added `src/lib/supabase/workspace-authorization.ts` for UUID validation, active membership checks, and role authorization. The membership check is queried using the authenticated SSR client, filters on the verified user's ID and requested workspace ID, and fails closed on lookup errors.

Added:

- `GET /api/workspaces`: returns only active memberships visible to the authenticated user.
- `POST /api/workspaces`: validates a workspace name, invokes the restricted `create_workspace` RPC, and verifies the returned workspace through the session-scoped client.
- Workspace-aware guards on the existing business routes. A supplied `x-workspace-id` header or `workspaceId` query value is validated against active membership; malformed IDs receive `400`, non-members or disallowed roles receive `403`, and membership lookup failures receive `503`.

The schema enables and forces RLS on every new business table. Policies require active membership through the fixed-search-path `public.has_workspace_role` helper supplied by the prerequisite migration:

- All active workspace roles can read business data.
- Owner/admin/manager can mutate business records; members are read-only.
- Only owner/admin can update settings or task-status configuration.
- Activity rows can only be inserted by staff for the current actor, with a record reference restricted to a row in the same workspace (or a null reference for deletion events). No activity update/delete grants are given.
- Related rows are separately RLS-protected, and composite foreign keys enforce same-workspace links.
- Column-scoped insert/update grants prevent clients from changing workspace IDs, record creators, IDs, and timestamps. Authenticated table grants are explicit; `anon` has no grants. The code uses no service-role key.

The existing membership and workspace policies remain those of the prerequisite migration. Membership management/invitations are not implemented. The new business tables are not yet exposed through an application repository, so the existing business APIs stay unavailable rather than falling back to shared hosted JSON.

Database constraints cover basic amounts, references, same-workspace/client relationships, and creator/workspace immutability. Higher-level rules such as checking aggregate payments against invoice totals and validating task status names must be enforced transactionally by the future business repository; CRUD integration is deliberately not included in this foundation phase.

## Tests and verification

Added `tests/workspace-authorization.test.cjs` for malformed IDs, membership/role checks, suspended membership, fail-closed lookup errors, and static assertions that every new business table has forced RLS, workspace-aware policies, composite relationships, and workspace immutability.

Added `database/tests/20261230_business_foundation_rls.test.sql`, a pgTAP suite for disposable Supabase/PostgreSQL use. It covers:

- Workspace defaults and active membership visibility.
- The authenticated `create_workspace` RPC and creation of its owner membership, settings, and default statuses.
- Owner/member/non-member reads and writes.
- Cross-workspace insert and update denial.
- Record creator ownership and immutability.
- Cross-workspace relationship rejection through composite foreign keys.
- The fixed-search-path role helper.

**The pgTAP suite has not been run.** There is no Supabase CLI, `psql`, configured local Supabase stack, or running Docker engine available here. Do not treat the JavaScript unit/static checks as proof of PostgreSQL or RLS behavior.

Local validation performed after implementation:

- `npm test`: **38 passed, 0 failed** (includes workspace membership, role, UUID, and schema-policy assertions).
- `npm run lint` (TypeScript): **passed**.
- Focused ESLint on changed authorization modules, routes, and tests: **passed**.
- `npm run build`: **passed**; Next.js reported two existing dynamic-filesystem tracing warnings from the local JSON store.
- `git diff --check`: **passed**.
- Production HTTP smoke checks without a session: `/api/workspaces`, `/api/records`, `/api/settings`, and `/api/task-statuses` returned `401`; `/dashboard` redirected to login.
- No migration or import SQL was executed.
- No JSON records, business backups, Phase 5A SQL, or draft schema were modified.

The Node test suite emits existing Node module-type warnings for imported TypeScript modules. The production build's two filesystem tracing warnings are from the still-local JSON store.

## Supabase configuration and manual work

The application still requires `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; no database secret/service-role credential should be placed in browser code. Authentication callback/SMTP settings remain those documented in `docs/supabase-setup.md`. Ensure `public` is exposed through the Supabase Data API and that pgTAP is available in the disposable test database before running the policy suite.

Before trying the new endpoints:

1. Inspect the target project's schema and migration history with privileged access.
2. Use a disposable Supabase project, not production.
3. Review and apply `20261229_auth_workspace_foundation.sql` first if it is not already applied and verified.
4. Review and apply `20261230_business_database_foundation.sql`.
5. Run the pgTAP file using the project's supported local/staging database test workflow.
6. Exercise workspace creation/listing with two test users and verify all denial cases directly against the database.
7. Keep the existing business APIs disabled until a separately reviewed tenant-scoped repository and end-to-end authorization tests are implemented.

No hosted database URL, credential, email delivery, migration result, or live RLS result was tested or claimed.

## Readiness decision

**The code foundation is prepared for disposable-database validation, not ready to enable business API integration.** The schema and authorization design are in place, but the migration and RLS tests require actual PostgreSQL/Supabase execution. After those pass, implement the Supabase repository and route-level tenant-scoped CRUD in a separate phase. Existing local JSON data should remain untouched until a reviewed import plan is made compatible with the auth-linked workspace schema and independently verified.
