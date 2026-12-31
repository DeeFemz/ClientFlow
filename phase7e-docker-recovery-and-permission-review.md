# Phase 7E: Docker Recovery And Permission Review

**Status: investigation complete; recovery and database verification remain pending.** No Docker startup/recovery command, migration, database query, or Supabase test was run during this review. No remote Supabase project was contacted and no business data, Docker container, or volume was modified or deleted.

## Docker Failure Findings

- Docker Desktop was not running at inspection time: no `Docker Desktop` or `com.docker.backend` process was present. `sc.exe query com.docker.service` returned error 1060, “The specified service does not exist as an installed service.” The service is not required to identify the observed failure; the Desktop backend logs are the stronger evidence.
- The selected Docker context is `desktop-linux`, pointing to `npipe:////./pipe/dockerDesktopLinuxEngine`. The `default` context points to `npipe:////./pipe/docker_engine`. The Linux pipe does not exist (`Test-Path` returned `False`); `docker info` failed because the named pipe was not found.
- Phase 7D's local status check reported no `supabase_db_clientflow` container. A retry returned `ProjectLifecycleLockBusyError` while another CLI start/stop was in progress. There is no evidence that a Supabase database container successfully started or that any migration ran.
- Docker Desktop 4.101.0 logs provide a concrete engine-level failure. The backend recorded `service containerd failed: panic detected in containerd`, `unexpected fault address`, and `SIGBUS: bus error`; its error dialog says Docker Desktop encountered an unexpected error and needs to close. Docker's VM log separately records `/run/containerd/containerd.sock` connection-refused errors and failed status checks, followed by VM poweroff. The backend later closed the Linux engine pipe.
- **Cause assessment:** Docker Desktop's embedded containerd crashed inside the Linux VM. This is the directly observed failure, not a PostgreSQL, migration-SQL, or RLS error. The Supabase startup attempt may have coincided with or added load to the failure, but no Supabase container was confirmed running; the available logs do not establish that Supabase itself caused the crash.
- At inspection time, Windows reported about **0.75 GB free RAM** of 7.82 GB and **4.24 GB free** on C:. Docker's data VHDX had a 7.79 GB logical file size (not a measurement of allocated disk blocks). No user `.wslconfig` was present and no recognized memory/CPU/disk caps were found in the inspected Docker settings. Low host resource headroom is a plausible contributor, but logs do not prove resource exhaustion: they contain no explicit OOM or disk-full diagnosis.

## WSL Findings

- `wsl --status` succeeded and reported WSL 2, WSL version `3.0.5.0`, kernel `6.18.58.1-1`, and Windows 11 Pro build `10.0.26300.10253`.
- `wsl --list --verbose` showed only `docker-desktop`, version 2, state `Stopped`; it is also the default distribution. No personal WSL distribution was listed.
- No matching WSL/Lxss event log was available through `Get-WinEvent -ListLog`. Historical Docker diagnostics include WSL command timeouts from December 11, but those predate this failure and do not establish the current cause.
- **Cause assessment:** WSL 2 is installed and its management commands respond. The Docker-only distro being stopped is consistent with Docker Desktop's VM/engine shutdown; current evidence does not show a WSL installation or distro-registration failure.

## Recommended Recovery

1. Do not select Docker Desktop's **Reset to factory defaults** action. It can remove Docker Desktop settings, images, containers, and local volumes; it is not justified by the available evidence and requires explicit approval.
2. First reclaim host memory and disk space using ordinary Windows cleanup/closing unused applications. Do not remove Docker data or prune containers/volumes as part of this recovery.
3. Launch Docker Desktop normally after resource headroom improves. Do not unregister `docker-desktop`, run a factory reset, or reinstall Docker. If a Docker error dialog appears, preserve its text and gather Docker Desktop diagnostics rather than resetting.
4. Verify `wsl --status`, `wsl --list --verbose`, `docker context show`, `docker info`, and `docker ps -a`. Proceed to local Supabase only if the Linux engine is healthy and remains reachable. Do not use `wsl --shutdown` without first accepting that it stops all WSL workloads.
5. If containerd panics again, stop and submit the Docker Desktop diagnostic bundle/support report. Review Docker Desktop's version-specific guidance before considering an update or reinstall; obtain approval before reinstalling or taking any action that can discard local state.

## Database Permission Findings

The grants in the business migration are to the PostgreSQL `authenticated` role, while RLS policies decide which active workspace roles may use those grants. The migration first revokes `anon` and `authenticated` table privileges, then explicitly grants the following:

| Business tables | Database writes permitted by grants and policies |
| --- | --- |
| `business_settings` | `owner` and `admin` may update the granted settings columns; no authenticated insert/delete grant |
| `business_task_statuses` | `owner` and `admin` may insert, update, and delete |
| `clients`, `projects`, `tasks`, `invoices`, `invoice_items`, `quotations`, `quotation_items`, `payments`, `expenses` | `owner`, `admin`, and `manager` may insert, update, and delete granted columns/rows |
| `activities` | `owner`, `admin`, and `manager` may insert qualifying activity rows; no authenticated update/delete grant |

`member` has read-only business access under these policies. `anon` is explicitly revoked from business-table access. This is a static review of unapplied SQL, not a runtime permission result.

### Policies And Workspace Isolation

- `business_settings_update_admin` allows update only when the current user has active `owner` or `admin` membership in that row's `workspace_id`, both before and after the update.
- `business_task_statuses_manage_admin` is `FOR ALL`, constrained by active `owner`/`admin` membership in the row's workspace.
- Each operational table has a `*_manage_staff` `FOR ALL` policy requiring active `owner`/`admin`/`manager` membership. Its `USING` and `WITH CHECK` conditions prevent accessing or writing rows under a workspace where the user lacks one of those roles.
- `activities_insert_staff` additionally requires `actor_id = auth.uid()`, staff membership, and a linked record in the same workspace when `record_id` is non-null.
- The shared `has_workspace_role` helper checks the exact `auth.uid()`, requested workspace ID, `status = 'active'`, and an allowed role. It is `SECURITY DEFINER` with an empty fixed `search_path`. Composite workspace foreign keys prevent cross-workspace linked records, and transfer triggers reject moving most business rows between workspaces. Activities do not have a transfer trigger, but authenticated users have no activity update grant or update policy.
- Static review indicates cross-workspace access is blocked by both RLS role checks and composite foreign keys. This is **not PostgreSQL/RLS verification**; the local database and tests have not run.
- The auth migration separately allows workspace owners to delete their workspace. Once business rows reference that workspace with `ON DELETE CASCADE`, this can delete that workspace's associated business rows. This is workspace-scoped rather than cross-tenant access, but it is destructive and should be explicitly tested and accepted before production use.

### CRUD Decision And Risk

- The Supabase application routes call `requireBusinessApiAccess`. With Supabase configured, the helper authenticates the user and checks workspace membership, then returns HTTP 503 stating that business records remain unavailable. That keeps the current Supabase-backed route path disabled.
- However, applying the business migration grants direct PostgREST/database writes to authenticated users in the permitted workspace roles. The route-level 503 does not revoke those grants or prevent a client from calling the Supabase Data API directly. This conflicts with “do not enable business CRUD yet” if that decision includes database/API access, even though the application routes remain gated.
- In development with Supabase unconfigured, the helper returns `null` and the existing API routes continue to the local JSON repository. That local-file behavior is separate from the database-backed permission decision.
- Recommended before applying the business migration: keep authenticated business-table access read-only until CRUD is approved. Revise the pending migration or add an explicit pre-CRUD migration that leaves `SELECT` grants/policies only and explicitly revokes table-level **and column-level** `INSERT`, `UPDATE`, and `DELETE` privileges from `authenticated`. Keep row-level policies restrictive; do not loosen them. Put the DML grants behind a later, explicitly approved phase. No migration was changed as part of this review.

## pgTAP Coverage Review

The current suite's 25 assertions provide useful but incomplete coverage:

- It checks owner reads and cross-workspace visibility, owner creation of a workspace, owner insertion of a client, creator enforcement, a cross-workspace insert denial, workspace-transfer rejection, cross-workspace deletion visibility, and a composite-FK failure.
- It checks that a member can read but cannot insert a client or update settings/task statuses; it also checks a non-member cannot read/insert and `anon` cannot select.
- It does not exercise `admin` or `manager` write authorization, suspended memberships, membership-role escalation/update/delete constraints, or the full business-table matrix. It lacks same-workspace positive update/delete cases and systematic cross-workspace update/delete attempts for each table. It does not test activity insertion constraints or `anon` DML. Its application unit test checks policy text statically; that is not a substitute for pgTAP execution.
- Expand the suite before enabling writes: test each table and each CRUD operation by role, expected allowed and denied outcomes, active versus suspended membership, cross-workspace changes and relations, activity actor/link validation, and workspace deletion/cascade behavior. While CRUD remains disabled, assert that `authenticated` lacks business DML privileges as well as checking RLS.

## Application Regression Checks

- `npm.cmd test`: **38 passed, 0 failed**. Existing Node module-type warnings were emitted.
- `npm.cmd run build`: **passed** (`BUILD_EXIT=0`). Next.js emitted two Turbopack warnings about dynamic filesystem access in `src/lib/business-store.cjs`; compilation, TypeScript, static page generation, and finalization completed.

## Exact Next Steps

1. Reclaim host RAM/disk headroom without deleting Docker state, then launch Docker Desktop normally; do not reset, prune, unregister, or reinstall.
2. Verify the WSL2 distro and Linux engine with the read-only checks above. If the containerd `SIGBUS` recurs, gather diagnostics and stop for review.
3. Before any migration application, keep direct business DML disabled by revising the pending permission grants to SELECT-only (including column-level revokes) and extend pgTAP to assert the disabled state. Preserve RLS and workspace checks.
4. After a later explicit CRUD approval, review the role matrix, workspace-delete cascade, and expanded pgTAP cases; only then add narrowly scoped DML grants in a separate approved phase.
5. Once the local engine and permission decision are both ready, start only the unlinked local Supabase stack, verify PostgreSQL access, apply migrations locally in order, and run the tests. Do not contact or migrate the remote project.
