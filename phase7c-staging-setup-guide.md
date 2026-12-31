# Phase 7C — Remote staging verification setup

**Purpose:** prepare a safe, repeatable way to verify the Phase 7 migrations against a confirmed disposable Supabase project. This guide does not apply or reset a database. Stop before any command marked **REMOTE CHANGE** unless you have personally confirmed the linked project is disposable staging.

## Current status

- The Phase 7B report found Supabase URL and publishable-key settings in local `.env.local`, but could not establish that they identify a disposable project or provide migration access. Do not infer the remote project's identity from the app's public URL/key.
- There is no `supabase/config.toml` in the ClientFlow repository, and the repository's migration files are under `database/migrations`, not the Supabase CLI's conventional `supabase/migrations` directory.
- Supabase CLI and `psql` were not installed globally; Scoop is unavailable. Docker is installed but its engine was not running.
- I invoked the official npm CLI package ephemerally with `npx.cmd --yes supabase@3.8.0`. It reported version **3.8.0**. This did not add a dependency or create a Supabase project config in ClientFlow.
- CLI help was checked for the top-level CLI, `migration`, `migration list`, `migration up`, `link`, `projects list`, `db push`, and `test db`. In this CLI version, `test db --remote` is supported; `db push --dry-run` is available.
- No remote project was linked or queried. No migration, test, reset, or import was run.

## Safe CLI setup on Windows

Supabase's official Windows installation instructions list Scoop. Scoop is not installed on this machine, and bootstrapping a new system package manager is unnecessary for this task. The npm-distributed CLI is also supported by Supabase. Use it through `npx` at the version verified above to avoid changing `package.json` or `package-lock.json`.

From PowerShell in the ClientFlow repository:

```powershell
npx.cmd --yes supabase@3.8.0 --version
npx.cmd --yes supabase@3.8.0 --help
npx.cmd --yes supabase@3.8.0 migration --help
npx.cmd --yes supabase@3.8.0 link --help
npx.cmd --yes supabase@3.8.0 migration list --help
npx.cmd --yes supabase@3.8.0 migration up --help
npx.cmd --yes supabase@3.8.0 db push --help
npx.cmd --yes supabase@3.8.0 test db --help
```

The CLI can also be installed globally using Scoop as documented by Supabase (`scoop bucket add supabase https://github.com/supabase/scoop-bucket.git`, then `scoop install supabase`). Do not install Scoop solely for this verification if the pinned `npx` approach works. Do not add a project dependency just to run these database checks.

Use the CLI login flow interactively when you are ready. Do not put a personal access token or database password on a command line, in `.env.local`, or in chat. The CLI stores its login token in the OS credential store when available; if not, Supabase documents a plaintext fallback under its user config directory. Check that the credential store is available and protect that fallback file before logging in.

## Identify and confirm a disposable project — manual action

1. Sign in to the Supabase Dashboard yourself and choose or create a **disposable staging/test project** with no customer data. Verify its organization, project name, status, region, and project URL. Do not use a production project or select the project currently configured in `.env.local` unless you have independently proven it is disposable.
2. In **Project Settings → General**, copy the project reference (project ref). It is also the `<ref>` segment in `https://supabase.com/dashboard/project/<ref>`. Confirm that this ref matches the project selected in the Dashboard. Keep the ref in your local PowerShell session only; it is not a secret, but selecting the wrong ref is dangerous.
3. Complete the interactive CLI login and confirm the account:

   ```powershell
   npx.cmd --yes supabase@3.8.0 login
   npx.cmd --yes supabase@3.8.0 whoami
   npx.cmd --yes supabase@3.8.0 projects list
   ```

   Compare the listed project name/ref with the Dashboard. If account, project, or environment is unclear, stop. Do not proceed with the app's `.env.local` values as a substitute for this check.

## Create an isolated CLI work directory

The following commands create a fresh, unique directory under the Windows temp directory. They do not create or link `supabase/` inside the ClientFlow repository:

```powershell
$RepoRoot = (Get-Location).Path
if (-not (Test-Path (Join-Path $RepoRoot 'database\migrations\20261229_auth_workspace_foundation.sql'))) {
  throw 'Run this from the ClientFlow repository root.'
}

$StageRoot = Join-Path $env:TEMP ("clientflow-phase7c-" + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $StageRoot | Out-Null
npx.cmd --yes supabase@3.8.0 --workdir $StageRoot init
if ($LASTEXITCODE -ne 0) { throw 'Supabase CLI init failed; stop here.' }

$StagingProjectRef = Read-Host 'Enter the confirmed disposable staging project ref'
if ($StagingProjectRef -notmatch '^[a-z]{20}$') {
  throw 'Project ref must be 20 lowercase letters. Re-check the Dashboard; do not guess.'
}
```

`init` creates only local CLI configuration in this unique temp directory. Do not use `--force`. Do not run `supabase link` from the ClientFlow root.

Now, manually compare `$StagingProjectRef` to the Dashboard and `projects list`. Only after that explicit confirmation, link this isolated temp workspace:

```powershell
npx.cmd --yes supabase@3.8.0 --workdir $StageRoot link --project-ref $StagingProjectRef
if ($LASTEXITCODE -ne 0) { throw 'Link failed; stop here.' }

$LinkedRefPath = Join-Path $StageRoot 'supabase\.temp\project-ref'
$LinkedProjectRef = (Get-Content $LinkedRefPath -Raw).Trim()
if ($LinkedProjectRef -ne $StagingProjectRef) {
  throw 'Linked ref does not match the confirmed staging ref. Do not run remote commands.'
}
Write-Output "Verified isolated CLI link to $LinkedProjectRef"
```

The CLI may ask for the database password during linking. Type it only into the interactive prompt after independently confirming the project. Do not add a `SUPABASE_DB_PASSWORD` variable or pass a password flag. Linking writes local link metadata and reads project configuration; it is not a migration. Still, treat the link as a manual checkpoint.

## Inspect remote state before preparing migrations

Before any migration is applied, open the selected staging project's **SQL Editor** and run the read-only inspection queries below. The project must be disposable, and you must know whether any relevant objects already exist. If the migration history is missing, tables already exist, or the database contains unexplained changes, stop and reconcile the state; do not run `migration repair`, `--include-all`, or a migration to force alignment.

```sql
select
  to_regclass('public.profiles') as profiles,
  to_regclass('public.workspaces') as workspaces,
  to_regclass('public.workspace_memberships') as workspace_memberships,
  to_regclass('public.business_settings') as business_settings,
  to_regclass('public.business_task_statuses') as business_task_statuses,
  to_regclass('public.clients') as clients,
  to_regclass('public.projects') as projects,
  to_regclass('public.tasks') as tasks,
  to_regclass('public.invoices') as invoices,
  to_regclass('public.invoice_items') as invoice_items,
  to_regclass('public.quotations') as quotations,
  to_regclass('public.quotation_items') as quotation_items,
  to_regclass('public.payments') as payments,
  to_regclass('public.expenses') as expenses,
  to_regclass('public.activities') as activities,
  to_regclass('supabase_migrations.schema_migrations') as migration_history;
```

If `migration_history` exists, inspect it:

```sql
select version
from supabase_migrations.schema_migrations
order by version;
```

Check RLS flags on existing relevant relations:

```sql
select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'profiles', 'workspaces', 'workspace_memberships',
    'business_settings', 'business_task_statuses', 'clients', 'projects',
    'tasks', 'invoices', 'invoice_items', 'quotations', 'quotation_items',
    'payments', 'expenses', 'activities'
  )
order by c.relname;
```

Check policies and authorization helper functions:

```sql
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'profiles', 'workspaces', 'workspace_memberships',
    'business_settings', 'business_task_statuses', 'clients', 'projects',
    'tasks', 'invoices', 'invoice_items', 'quotations', 'quotation_items',
    'payments', 'expenses', 'activities'
  )
order by tablename, policyname;

select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in (
    'business_settings', 'business_task_statuses', 'clients', 'projects', 'tasks',
    'invoices', 'invoice_items', 'quotations', 'quotation_items', 'payments',
    'expenses', 'activities'
  )
order by table_name, grantee, privilege_type;

select grantee, table_name, column_name, privilege_type
from information_schema.column_privileges
where table_schema = 'public'
  and table_name in (
    'business_settings', 'business_task_statuses', 'clients', 'projects', 'tasks',
    'invoices', 'invoice_items', 'quotations', 'quotation_items', 'payments',
    'expenses', 'activities'
  )
order by table_name, grantee, column_name, privilege_type;

select p.oid::regprocedure as function_name, p.prosecdef as security_definer,
       p.proconfig as function_settings,
       pg_get_functiondef(p.oid) as definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'set_updated_at', 'sync_auth_user_profile', 'has_workspace_role',
    'create_workspace', 'initialize_workspace_business_data',
    'prevent_workspace_transfer', 'enforce_record_creator'
  )
order by p.proname;
```

Compare results with both local migration files and the Phase 7B report. An object existing is not proof its policy/definition is correct. If either migration is already applied or its objects partially exist, stop; do not rerun it or repair the history automatically.

## Stage and inspect the authentication migration

The files in `database/migrations` are intentionally not modified. The Supabase CLI expects version-prefixed scripts under `supabase/migrations`; copy the original into the temporary CLI project with a 14-digit migration version. Keep this order: authentication/workspace foundation first, then business foundation.

```powershell
$CliMigrations = Join-Path $StageRoot 'supabase\migrations'
New-Item -ItemType Directory -Force -Path $CliMigrations | Out-Null

Copy-Item `
  (Join-Path $RepoRoot 'database\migrations\20261229_auth_workspace_foundation.sql') `
  (Join-Path $CliMigrations '20261229000000_auth_workspace_foundation.sql')

npx.cmd --yes supabase@3.8.0 --workdir $StageRoot migration list --remote=$StagingProjectRef
if ($LASTEXITCODE -ne 0) { throw 'Could not inspect remote migration history; stop.' }

npx.cmd --yes supabase@3.8.0 --workdir $StageRoot db push --dry-run --remote=$StagingProjectRef
if ($LASTEXITCODE -ne 0) { throw 'Dry-run failed; do not apply migrations.' }
```

Review the output. It must identify only the expected auth/workspace migration as pending. If any other migration is pending, the remote version does not match the Dashboard ref, the remote history is absent/inconsistent, or the CLI output is ambiguous, stop and investigate. The earlier SQL Editor inspection must also show a clean compatible schema; do not rely on the dry-run alone.

### Apply authentication migration — explicit manual approval point

**The following command changes the linked remote database. Do not run until the ref, project environment, SQL inspection, history, and dry-run have all been reviewed by you.**

```powershell
npx.cmd --yes supabase@3.8.0 --workdir $StageRoot migration up --remote=$StagingProjectRef
if ($LASTEXITCODE -ne 0) { throw 'Auth migration failed; stop and inspect the staging database before retrying.' }

npx.cmd --yes supabase@3.8.0 --workdir $StageRoot migration list --remote=$StagingProjectRef
```

Confirm the auth version is recorded and that `profiles`, `workspaces`, `workspace_memberships`, `has_workspace_role(uuid,text[])`, and `create_workspace(text)` exist with expected policies before continuing. Never rerun it simply because a subsequent command fails.

## Stage and apply the business foundation

Only after the auth migration is confirmed applied and inspected, add the second SQL file to the temporary CLI project:

```powershell
Copy-Item `
  (Join-Path $RepoRoot 'database\migrations\20261230_business_database_foundation.sql') `
  (Join-Path $CliMigrations '20261230000000_business_database_foundation.sql')

npx.cmd --yes supabase@3.8.0 --workdir $StageRoot migration list --remote=$StagingProjectRef
if ($LASTEXITCODE -ne 0) { throw 'Could not inspect remote migration history; stop.' }

npx.cmd --yes supabase@3.8.0 --workdir $StageRoot db push --dry-run --remote=$StagingProjectRef
if ($LASTEXITCODE -ne 0) { throw 'Dry-run failed; do not apply the business migration.' }
```

Review that the only pending script is `20261230000000_business_database_foundation.sql`, and verify the authentication version is already applied. **Do not proceed** if not.

### Apply business migration — explicit manual approval point

**This is a remote database change. Run only on the confirmed disposable staging project, after reviewing the dry-run and SQL diff.**

```powershell
npx.cmd --yes supabase@3.8.0 --workdir $StageRoot migration up --remote=$StagingProjectRef
if ($LASTEXITCODE -ne 0) { throw 'Business migration failed; stop and inspect the staging database before retrying.' }

npx.cmd --yes supabase@3.8.0 --workdir $StageRoot migration list --remote=$StagingProjectRef
```

`migration up` applies pending migrations in order. The staged directory is intentionally populated one migration at a time so each application has a separate review and verification checkpoint.

## Run the PostgreSQL RLS suite — manual test action

In the staging Dashboard, confirm the `extensions` schema exists and enable the `pgtap` extension if needed. The test SQL itself uses synthetic `example.test` accounts and a transaction rollback; do not substitute customer data. It inserts into `auth.users` and uses Supabase roles, so run it only against the disposable project.

After both migrations are recorded as applied, run:

```powershell
$RlsTest = Join-Path $RepoRoot 'database\tests\20261230_business_foundation_rls.test.sql'
npx.cmd --yes supabase@3.8.0 --workdir $StageRoot test db --remote=$StagingProjectRef --jobs 1 $RlsTest
if ($LASTEXITCODE -ne 0) { throw 'pgTAP failed; do not enable business CRUD. Preserve output and investigate.' }
```

The CLI help for Supabase CLI 3.8.0 confirms `test db --remote=<ref>` and an optional test path. Capture the actual command output. Do not report the tests passing unless this command succeeds against the confirmed staging project.

## Post-migration verification

Repeat the SQL Editor queries above. Confirm:

- Both migration versions are present and ordered.
- All 12 business relations exist.
- Each business table has `relrowsecurity = true` and `relforcerowsecurity = true`.
- Policies call `public.has_workspace_role` with the intended active roles.
- `anon` has no business-table grants and `authenticated` grants are explicitly column-scoped where required.
- `has_workspace_role`, `create_workspace`, and trigger functions have the expected definitions and fixed search paths.
- Composite foreign keys include `workspace_id`; workspace transfer and creator mutation triggers are present.
- The pgTAP result reports all planned assertions passing.

Then manually exercise the application with two synthetic test users/workspaces and a non-member: verify workspace listing is per-user; non-member business requests return `403`; malformed workspace IDs return `400`; unauthenticated requests return `401`; and the existing business APIs still fail closed rather than returning local JSON. The schema-only SQL tests are not a substitute for this HTTP check.

## Commands explicitly out of scope

Do **not** run any of the following as part of this verification:

```text
supabase db reset
supabase db down
supabase migration down
supabase migration repair
supabase db push --include-all
supabase db push --yes
```

Do not run `db push` without `--dry-run` before manual review. Do not use `--yes`. Do not run the Phase 5A generated SQL or import any JSON records. Never switch to a different project ref to “make the command work.”

## References

- [Supabase CLI installation](https://supabase.com/docs/guides/local-development/cli/getting-started)
- [Supabase local database migrations](https://supabase.com/docs/guides/local-development/database-migrations)
- [Supabase database testing](https://supabase.com/docs/guides/database/testing)
- [Supabase CLI `link`](https://supabase.com/docs/reference/cli/supabase-link)
- [Supabase CLI `migration list`](https://supabase.com/docs/reference/cli/supabase-migration-list)
- [Supabase CLI `db push`](https://supabase.com/docs/reference/cli/supabase-db-push)
- [Supabase CLI `test db`](https://supabase.com/docs/reference/cli/supabase-test-db)

**Readiness remains blocked.** This guide only prepares the manual staging workflow; no remote database was linked, changed, reset, or tested.
