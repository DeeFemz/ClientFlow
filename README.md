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
npm run build
```

Use `npm start` after a production build. The alternative dependency-free local server is available with `npm run live`.

## Project structure

- `src/components/live-workspace.tsx` contains the Next.js workspace interface and record forms.
- `src/app/dashboard` and `src/app/workspace` contain the workspace routes.
- `src/app/api/records` provides the record API.
- `src/lib/business-store.cjs` stores business records and calculates invoice amounts.
- `data/workspace.json` is the local data file. Settings can export a copy.
- `tests` contains business workflow tests.

## Collaboration planning

See [Team collaboration plan](docs/team-collaboration-plan.md) for the proposed architecture, domain model, integration phases and current prerequisites.

Amounts are stored in kobo and displayed in naira. The current edition uses one local workspace. Online accounts, separate business workspaces, hosted storage and subscription billing remain future milestones. The local file store requires a persistent writable filesystem.
