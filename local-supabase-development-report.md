# Local Supabase development environment — readiness report

**Assessment: setup is feasible without another hosted project or a subscription change, but PostgreSQL/RLS verification is currently blocked because Docker Desktop's engine is not running.** No remote Supabase project was contacted.

## What was inspected

- Current ClientFlow Supabase configuration and environment-variable names.
- Phase 7, Phase 7B, and Phase 7C reports.
- `database/migrations/20261229_auth_workspace_foundation.sql`.
- `database/migrations/20261230_business_database_foundation.sql`.
- `database/tests/20261230_business_foundation_rls.test.sql`.
- Existing package scripts, `.gitignore`, `.env.example`, and Supabase setup documentation.
- Windows container runtime, CLI, and database client availability.

The Phase 7 reports describe the intended workspace/business schema, API authorization, and the fact that business CRUD and JSON import remain disabled. Phase 7B and Phase 7C explicitly state that the migrations have not been verified against a running PostgreSQL/Supabase instance.

## Environment findings

| Component | Result |
|---|---|
| Docker CLI | Installed, version 29.10.1 |
| Docker Desktop engine | Not reachable. `docker info` failed because the `dockerDesktopLinuxEngine` named pipe is absent. No Docker Desktop/backend process was found running. |
| Docker contexts | `desktop-linux` and `default` are listed; this does not mean either engine is running. |
| Podman | Not found on PATH |
| Supabase CLI installed globally | Not found on PATH |
| Supabase CLI via npm | `npx.cmd --yes supabase@3.8.0 --version` returned 3.8.0. Relevant local `start`, `migration up`, and `test db` help was checked. The package is available through npm's cache; no project dependency was added. |
| `psql` | Not found on PATH; not required for the CLI migration/test workflow |
| WSL | `wsl.exe` is present, but `wsl --status` did not complete during the check and was stopped. WSL readiness is therefore unknown. |
| Supabase project config | No `supabase/config.toml` or `supabase/` directory exists in the repository. |
| Existing migration layout | Source migrations are in `database/migrations`; the test is in `database/tests`. Supabase CLI convention expects a `supabase/` project directory. |
| Local environment variables | `.env.local` has the public Supabase URL and publishable-key variable names set. Values were not displayed. `.gitignore` ignores `.env*` except `.env.example`. Treat the configured URL as potentially pointing to the existing hosted project; do not use it as local credentials. |

### Missing dependencies and blockers

1. **A running Linux-container engine** is the immediate blocker. Docker Desktop is already installed; start it and confirm `docker info` succeeds before using the Supabase CLI. Supabase local development runs multiple containers and needs the Linux engine. Do not install a second container runtime unless Docker Desktop cannot be made available.
2. **Global Supabase CLI** is absent but is not a blocker: the verified pinned `npx.cmd` invocation works without changing `package.json` or `package-lock.json`.
3. **`psql`** is absent but is not a blocker for the planned CLI workflow. It can be installed separately only if later manual SQL inspection requires it.
4. **Podman** is absent. It is not a verified substitute for Docker Desktop in this setup.
5. **WSL2 readiness is unknown** and should be checked if Docker Desktop reports a WSL or virtualization problem.

No runtime, package, or Windows feature was installed or changed during this inspection.

## Migration and RLS test readiness

The two migrations are written for Supabase PostgreSQL: they rely on `auth.users`, `auth.uid()`, Supabase database roles, and the standard `public` schema. The business migration explicitly depends on the earlier profile/workspace/membership migration. Both scripts are transaction-wrapped and have a dependency-compatible order:

1. `20261229_auth_workspace_foundation.sql`
2. `20261230_business_database_foundation.sql`
3. `20261230_business_foundation_rls.test.sql`

The Phase 7C CLI check established that local `supabase migration up` is local by default and `supabase test db` accepts an explicit SQL test path and is local by default. The existing suite declares `plan(25)` and contains exactly 25 pgTAP assertion calls. It uses synthetic `example.test` users and fixed UUID fixtures, switches among `authenticated` and `anon`, and rolls fixture data back.

**Static compatibility assessment:** no SQL change is presently identified as necessary to put these files into the standard local Supabase CLI layout. The repository does need local CLI scaffolding and versioned copies of the migrations under `supabase/migrations`. Keep the original SQL files under `database/` as the source of truth; compare or refresh copies whenever a source migration changes. The test CLI accepts an explicit SQL test path, so the existing `database/tests` location can be used without moving the test.

**Not verified:** neither migration has been parsed or applied by PostgreSQL in this environment, and none of the 25 pgTAP assertions have run. Docker unavailability prevented local Supabase startup. The unit tests below are not evidence of database execution or actual RLS isolation.

The local Supabase stack can test the database-level workspace membership, role checks, forced RLS, and cross-workspace restrictions in the SQL suite. It does not by itself prove the hosted production configuration, email delivery, or all HTTP/API behaviors. Keep application business CRUD disabled until database tests and separate API/session tests pass.

## Checks actually run

- `npm.cmd test`: **38 passed, 0 failed**. This includes application/unit and static SQL-policy assertions, not PostgreSQL tests.
- Docker CLI: **29.10.1 installed**; `docker info` failed to connect to the local Linux engine.
- `npx.cmd --yes supabase@3.8.0 --version`: **3.8.0**.
- Supabase CLI help: checked local `start`, `migration up`, `migration list`, `test db`, `init`, and `stop`. No command that starts a stack, applies a migration, resets a database, logs in, or links a project was run.
- pgTAP file: declared plan **25**; found **25** assertion calls. This is a file-structure check only.
- Migration source files: each has one `BEGIN` and one `COMMIT`.
- WSL status: attempted but did not complete; no conclusion drawn.

The test runner emitted existing Node module-type warnings for imported TypeScript modules; the test suite still passed.

## Data and remote-project safety

- No remote login, link, project list, database connection, or migration command was run.
- No migration or test SQL was executed.
- No business JSON, backup, or other application data was read or modified for this task.
- No package manifest or lockfile change was made.
- Do not use the hosted values in `.env.local` for local database checks. When optionally testing the web app, use explicit process-scoped local URL/key overrides and never use a service-role key.
- No business CRUD was enabled and no import was run.

## Conclusion

ClientFlow's existing migrations and pgTAP suite **can be tested locally with the Supabase CLI once Docker Desktop's Linux engine is running**. They are not verified yet. The safe next step is to start/repair the existing Docker Desktop installation, check for pre-existing Supabase containers/volumes, then follow [the local setup guide](local-supabase-development-setup-guide.md). No new hosted Supabase project or subscription upgrade is required.

If Docker cannot be made available, native PostgreSQL alone is not an equivalent substitute for this test: it would require manually recreating Supabase Auth schemas, roles, and `auth.uid()`, so it could produce misleading RLS results. In that case, stop short of claiming Supabase/RLS verification rather than treating an emulated database as proof.
