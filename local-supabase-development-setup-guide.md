# Local Supabase development setup — Windows

This guide uses the existing ClientFlow repository, a local Supabase stack, and the already available pinned CLI package. It does not require another hosted project or an upgraded Supabase subscription. **Do not log in, link a project, pass `--remote`, apply migrations remotely, or use production credentials.**

## Current starting point

- Docker Desktop is installed (Docker CLI 29.10.1), but its Linux engine was not reachable during inspection.
- Supabase CLI is not installed globally; the pinned npm invocation below works without adding a project dependency.
- No `supabase/` directory or `supabase/config.toml` exists yet.
- Source migrations and pgTAP test remain in `database/`.
- `.env.local` has Supabase settings whose values were intentionally not displayed. Assume they may identify the existing hosted project; do not use them to connect the application to local Supabase.

## 1. Start and verify the local container runtime

Manually start **Docker Desktop** from the Windows Start menu. Wait until it reports that its engine is running. Use Linux containers / the WSL 2 backend if prompted; Supabase's local services use Linux containers.

In PowerShell, from the ClientFlow repository root:

```powershell
docker --version
docker context show
docker info
docker ps -a
docker volume ls
```

`docker info` must return server information. `docker context show` should normally identify `desktop-linux`. Inspect existing containers and volume names before starting a stack. If you find existing Supabase containers or volumes whose ownership/purpose is unclear, stop and investigate; do not remove them or run a reset. If Docker Desktop reports a WSL/virtualization issue, check its own diagnostics and Windows optional-feature/WSL setup before installing another runtime.

## 2. Verify and invoke the Supabase CLI

Use the pinned CLI package through `npx.cmd`. This does not add a dependency to ClientFlow:

```powershell
npx.cmd --yes supabase@3.8.0 --version
npx.cmd --yes supabase@3.8.0 start --help
npx.cmd --yes supabase@3.8.0 migration up --help
npx.cmd --yes supabase@3.8.0 test db --help
```

The checked version was 3.8.0. Both `migration up` and `test db` target the local database by default. Do not add a `--remote` flag. No CLI login or project link is needed for local development.

## 3. Create local CLI configuration

First confirm this repository still has no `supabase/` directory. If one exists, inspect it and stop rather than overwriting it.

```powershell
$RepoRoot = (Get-Location).Path
if (-not (Test-Path (Join-Path $RepoRoot 'database\migrations\20261229_auth_workspace_foundation.sql'))) {
  throw 'Run this from the ClientFlow repository root.'
}
if (Test-Path (Join-Path $RepoRoot 'supabase')) {
  throw 'A supabase directory already exists. Inspect it; do not overwrite it.'
}

npx.cmd --yes supabase@3.8.0 init
if ($LASTEXITCODE -ne 0) { throw 'Supabase local init failed.' }
```

`init` creates local CLI configuration only. It must not be run with `--force`. Review the generated `supabase/config.toml` before starting containers.

The CLI expects migration files under `supabase/migrations` with 14-digit timestamps. Preserve the existing source files and copy them under versioned names:

```powershell
$MigrationDir = Join-Path $RepoRoot 'supabase\migrations'
New-Item -ItemType Directory -Force -Path $MigrationDir | Out-Null

Copy-Item `
  (Join-Path $RepoRoot 'database\migrations\20261229_auth_workspace_foundation.sql') `
  (Join-Path $MigrationDir '20261229000000_auth_workspace_foundation.sql')
Copy-Item `
  (Join-Path $RepoRoot 'database\migrations\20261230_business_database_foundation.sql') `
  (Join-Path $MigrationDir '20261230000000_business_database_foundation.sql')

Get-FileHash (Join-Path $RepoRoot 'database\migrations\20261229_auth_workspace_foundation.sql')
Get-FileHash (Join-Path $MigrationDir '20261229000000_auth_workspace_foundation.sql')
Get-FileHash (Join-Path $RepoRoot 'database\migrations\20261230_business_database_foundation.sql')
Get-FileHash (Join-Path $MigrationDir '20261230000000_business_database_foundation.sql')
```

For each pair, compare the SHA256 hash values and proceed only when they match. Treat `database/migrations` as the source of truth. If a source migration changes, refresh and recheck its local CLI copy. Do not edit the existing migration files to accommodate this folder layout.

## 4. Start a local-only Supabase stack

After confirming Docker is running and the generated config is correct:

```powershell
npx.cmd --yes supabase@3.8.0 start
if ($LASTEXITCODE -ne 0) { throw 'Local Supabase failed to start; do not proceed.' }

npx.cmd --yes supabase@3.8.0 status
docker ps
```

Check that the API and database endpoints shown are loopback/local addresses (normally `127.0.0.1`) and that the containers are healthy. Supabase Studio is normally available at `http://127.0.0.1:54323`. Do not copy local keys or database passwords into chat, source files, or `.env.local`.

If startup fails, capture the local error and stop. Do not change project refs or add remote flags to make a command succeed.

## 5. Apply the migrations locally, in order

Confirm the local status first, then apply pending migrations to the local stack:

```powershell
npx.cmd --yes supabase@3.8.0 migration up
if ($LASTEXITCODE -ne 0) { throw 'Local migration failed; stop and inspect the local error.' }

npx.cmd --yes supabase@3.8.0 migration list
```

The applied order must be:

1. `20261229000000_auth_workspace_foundation.sql`
2. `20261230000000_business_database_foundation.sql`

Do not continue after a migration error; inspect the local database and error rather than editing applied history or forcing migration repair. This procedure applies only to the local Supabase stack because it uses no link and no remote flag.

## 6. Run the existing 25 pgTAP assertions locally

The test suite's declared `plan(25)` was checked against its 25 assertion calls. It creates synthetic `example.test` fixtures and ends with a transaction rollback.

Run it serially against local PostgreSQL:

```powershell
npx.cmd --yes supabase@3.8.0 test db --jobs 1 `
  (Join-Path $RepoRoot 'database\tests\20261230_business_foundation_rls.test.sql')
if ($LASTEXITCODE -ne 0) {
  throw 'Local pgTAP suite failed; preserve the output and do not enable business CRUD.'
}
```

Do not add `--remote`. Do not run `supabase db reset` as part of this guide: it is destructive to the targeted local database and is unnecessary for the initial fresh stack. The existing SQL test wraps its fixtures in a transaction and rolls them back.

Record actual output. A successful result verifies these assertions against this local Supabase/PostgreSQL version only; it does not prove hosted-project state, production behavior, email delivery, or every application API path.

## 7. Optional local web-app auth testing

The existing `.env.local` values may point at the hosted project. Do not let Next.js inherit them when deliberately testing against the local stack. Open a separate PowerShell window in the repo and set process-scoped local values from the local CLI status output:

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321'
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = '<local anon/publishable key shown by local supabase status>'
npm.cmd run dev
```

Use only the local anon/publishable key, never a service-role/secret key. Do not save the placeholder or local key in a tracked file. When finished, stop the dev server with Ctrl+C and clear the overrides in that PowerShell session:

```powershell
Remove-Item Env:\NEXT_PUBLIC_SUPABASE_URL -ErrorAction SilentlyContinue
Remove-Item Env:\NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY -ErrorAction SilentlyContinue
```

Email testing with the local Mailpit service is separate from verifying the SQL/RLS suite. Business CRUD must remain disabled even if local database assertions pass.

## 8. Stop safely

When finished, stop the local stack without deleting volumes:

```powershell
npx.cmd --yes supabase@3.8.0 stop
```

Run it from the ClientFlow repo with its local Supabase config. Do not add `--all` (which targets all local Supabase instances) or `--no-backup` (which deletes data volumes). Do not remove Docker volumes or containers as cleanup unless you have identified their ownership and explicitly decided the local data is disposable. Local stack state is separate from the existing business JSON files; this guide does not import, rewrite, or delete those files.

## If Docker Desktop cannot be used

The safest next step on this machine is to repair/start the already-installed Docker Desktop Linux engine. Podman is not installed, and a Podman-compatible endpoint has not been validated with the Supabase CLI here. Native PostgreSQL can check some generic SQL syntax, but it does not include Supabase Auth's `auth.users`, `auth.uid()`, or its `anon`/`authenticated` roles by default. Hand-creating substitutes could give misleading RLS results and is not an equivalent verification. Do not report the migrations or Supabase RLS as tested until the actual local Supabase stack has run successfully.
