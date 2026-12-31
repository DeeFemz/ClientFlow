# ClientFlow

ClientFlow is a local business workspace for clients, projects, tasks, invoices, quotations, payments and expenses.

## Run with Next.js

Open this folder in VS Code and run

```powershell
npm install
npm run dev
```

Open [http://localhost:3000/dashboard](http://localhost:3000/dashboard). If the existing ClientFlow server is already running on port 3000, use that instance or stop it before starting a development server.

## Checks

```powershell
npm test
npm run lint
npm run lint:eslint
npm run build
```

Use `npm start` after a production build. The alternative dependency-free local server is available with `npm run live`.

## Project structure

- `src/components/live-workspace.tsx` contains the Next.js workspace interface and record forms.
- `src/components/auth-form.tsx` contains Supabase email/password signup, sign-in and recovery forms.
- `src/lib/supabase` contains cookie-based browser/server clients and authentication helpers.
- `src/proxy.ts` refreshes and checks sessions before protected routes.
- `src/app/dashboard` and `src/app/workspace` contain the workspace routes.
- `src/app/api/records` provides the record API.
- `src/lib/business-store.cjs` stores business records and calculates invoice amounts.
- `data/workspace.json` is the local data file. Settings can export a copy.
- `tests` contains business workflow tests.

See [Supabase account setup](docs/supabase-setup.md) to configure authentication and review the proposed profile/workspace migration. Business records are still stored locally and are not separated by account; with Supabase configured, business APIs remain unavailable until tenant-scoped storage is implemented.
See the [authentication verification report](docs/auth-verification-report.md) and [manual auth testing guide](docs/auth-manual-test-guide.md) for validation results, hosted blockers, and next steps.
The [Phase 7 database foundation report](phase7-database-foundation-report.md) documents the prepared business schema and workspace endpoints. Its migration has not been applied or validated against PostgreSQL.

## Collaboration planning

See [Team collaboration plan](docs/team-collaboration-plan.md) for the proposed architecture, domain model, integration phases and current prerequisites.

Amounts are stored in kobo and displayed in naira. The current edition uses one local workspace. Separate business workspaces, hosted storage and subscription billing remain future milestones. The local file store requires a persistent writable filesystem.
