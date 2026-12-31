# Phase 7F: Database Authorization Hardening Report

**Status: static review and test-suite expansion complete; PostgreSQL verification not performed.** Docker Desktop's engine remains unavailable. No migration was applied or changed, no remote Supabase project was contacted, and no existing business data was modified. The new SQL tests have not executed against PostgreSQL; no RLS security verification is claimed.

## Authorization Matrix

The following describes the current business migration, assuming the row belongs to the indicated workspace and the membership is active. `authenticated` is the database role used by Supabase for signed-in PostgREST requests. The application's Next.js API gate is separate and does not change this direct database/API matrix.

| Business table group | Owner | Admin | Manager | Member | Unauthenticated (`anon`) |
| --- | --- | --- | --- | --- | --- |
| `business_settings` | SELECT, UPDATE | SELECT, UPDATE | SELECT | SELECT | None |
| `business_task_statuses` | SELECT, INSERT, UPDATE, DELETE | SELECT, INSERT, UPDATE, DELETE | SELECT | SELECT | None |
| `clients`, `projects`, `tasks`, `invoices`, `invoice_items`, `quotations`, `quotation_items`, `payments`, `expenses` | SELECT, INSERT, UPDATE, DELETE | SELECT, INSERT, UPDATE, DELETE | SELECT, INSERT, UPDATE, DELETE | SELECT | None |
| `activities` | SELECT, INSERT | SELECT, INSERT | SELECT, INSERT | SELECT | None |

Additional column restrictions apply: inserts and updates are limited to explicitly granted columns. `business_settings` has no authenticated INSERT/DELETE grant; `activities` has no authenticated UPDATE/DELETE grant. Active role membership is evaluated per row's workspace. Suspended and non-member users have no business-row access under the policies. The `service_role` is a privileged server credential and typically bypasses RLS; it must never be exposed to a browser or untrusted caller.

## Findings And Risks

- The business migration explicitly revokes table privileges from `anon` and `authenticated`, then grants authenticated SELECT and, for the groups above, DML. Policies named `*_manage_staff`, `business_task_statuses_manage_admin`, `business_settings_update_admin`, and `activities_insert_staff` make these writes available to the matching active workspace roles.
- `has_workspace_role` matches `auth.uid()`, `workspace_id`, active status, and allowed role. Business RLS is both enabled and forced. The policy expressions use that helper for row scope; composite workspace foreign keys constrain linked rows; transfer triggers reject workspace changes on most tables. These are sound static design signals, not proof from PostgreSQL execution.
- The migration permits direct business writes through PostgREST as soon as it is applied. The generated Supabase config exposes `public` through the Data API. A user can call Supabase endpoints directly without using Next.js. The Next.js `requireBusinessApiAccess` helper authenticates and validates membership, but returns HTTP 503 after that validation, so it blocks the application routes only; it cannot revoke the direct database grants.
- Accordingly, current app CRUD remains unavailable through the Supabase-backed Next.js routes, but the pending business migration would enable authenticated database CRUD for owners/admins/managers, admin task-status management, and staff activity insertion. This conflicts with a product decision that business CRUD must remain disabled at the database/API layer.
- `business_settings` permits UPDATE to owners/admins but exposes no DELETE. `business_task_statuses` permits all DML to owners/admins. Operational records permit all DML to staff. `activities` is append/read only for staff. This asymmetric model should be explicit in product requirements and reviewed for audit/history expectations.
- Workspace deletion is granted to workspace owners in the auth foundation migration. Business records have cascading workspace foreign keys, so deleting a workspace may delete its associated business data. This is tenant-scoped but destructive; add an explicit authorization test and product decision before production use.
- The existing 25-test suite covers selected owner/member/non-member denials, some cross-workspace visibility and inserts, a client transfer attempt, a cross-tenant relation, and one cross-workspace delete visibility check. It did not cover the full role/table/operation matrix, admin/manager positive writes, suspended members, the full `anon` DML surface, or systematic cross-workspace UPDATE/DELETE. It also expected trigger SQLSTATEs for authenticated changes to `created_by` and `workspace_id`, although column grants reject those statements earlier with `42501`; those two expectations are now corrected in the source test.

## Recommended MVP Permission Model

Until business CRUD is explicitly approved, keep direct PostgREST business writes disabled. For the pre-CRUD migration state, retain the intended member-scoped SELECT grants/policies if business reads are approved, but explicitly revoke authenticated table-level and column-level `INSERT`, `UPDATE`, and `DELETE` on all business tables. Do not rely on the Next.js 503 gate as the database authorization boundary. Keep RLS enabled/forced and retain restrictive workspace predicates. Add later DML grants only in a separately reviewed migration after the MVP write workflows, role rules, audit requirements, and API behavior are approved.

Do not edit an already-applied migration to change history. Since these migrations have not been applied locally, propose the permission adjustment against the pending migration before applying it, or add a new ordered migration if the source becomes shared/applied elsewhere. In either case, first review the exact SQL diff and its effect on desired reads, seed/trigger behavior, and administrative paths; this phase does not make that edit.

## Expanded Tests

Added `database/tests/20261231_business_authorization_matrix.test.sql` as a separate, rollback-only pgTAP suite. Its 50 planned assertions cover:

- Direct-grant matrices for SELECT/INSERT/UPDATE/DELETE on all 12 business tables for `authenticated`, and all four operations for `anon`.
- Read isolation for owner, admin, manager, member, suspended member, and non-member across two workspaces and all business tables.
- Positive owner/admin/manager DML through `SECURITY INVOKER` helper functions, exercising the database permissions independently of Next.js routes.
- Member, suspended-member, and non-member denials for INSERT across all business tables, and UPDATE/DELETE denial across all business tables.
- Cross-workspace UPDATE and DELETE attempts across all business tables, plus workspace ID reassignment attempts across all business tables.
- Admin membership management boundaries, manager task-status restrictions, member self-promotion/self-deletion denials, anonymous access denial, and privileged-context checks of defensive creator/workspace-transfer triggers.

The existing suite remains separately planned at 25 assertions. Both files pass editor SQL diagnostics, and a structural count check found 25/25 and 50/50 declared plan/assertion calls. These checks do **not** parse or execute SQL against PostgreSQL. The helper functions and fixtures are enclosed in a transaction ending in `ROLLBACK`; execution against a disposable local Supabase test database is still required. Review the suite with the migration SQL and run it before treating any expected matrix result as confirmed.

## Validation Results

- `npm.cmd test`: **38 passed, 0 failed**. Node emitted existing module-type warnings.
- pgTAP structural plan check: original suite **25 planned / 25 calls**; new matrix **50 planned / 50 calls**.
- SQL editor diagnostics: no reported errors in either test file.
- PostgreSQL/pgTAP: **Not run**. Docker Desktop's Linux engine failure remains unresolved, so no database authorization behavior has been verified.

## Next Steps

1. Review the proposed no-business-DML MVP model and confirm whether authenticated users should retain direct PostgREST SELECT access before the application read path is ready.
2. Review the added test SQL, especially transactional helper functions, expected SQLSTATEs, and workspace deletion/cascade behavior.
3. Keep both original migrations unchanged until that permission proposal is accepted. Then prepare the pending migration permission diff and review it separately; do not apply it yet.
4. Restore Docker Desktop's containerd/WSL engine without factory reset, pruning, volume deletion, or distro unregistering. Verify `docker info` before attempting local Supabase startup.
5. On a disposable local stack, apply the reviewed migrations and execute both pgTAP files serially. Capture actual output and repair failures without relaxing workspace isolation.
6. Only after database tests pass and a separate CRUD approval, introduce narrowly scoped write grants and expand positive/negative tests for each approved write workflow.
