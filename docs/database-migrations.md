# Database migration preparation

## Current status

No Supabase database migration has been applied or created in an automatically applied migrations directory. The existing `database/business-schema.draft.sql` remains an offline business-data model. It is not a deployable hosted schema.

## Import proposal

The preparation tool reads the Phase 4 normalized bundle, reconstructs the business representation from its retained source records, and compares the result with every prepared table. It checks financial totals, links, duplicates and supported fields through the existing migration model.

From the `clientflow` directory, with Node.js 22.18 or newer, run

```powershell
npm run import:prepare -- --bundle data/migration-prep-phase4-20261228/business-bundle.json --out data/import-plan-next
```

The output directory must be new. The command writes an offline SQL proposal and a JSON report. It does not connect to a database. The report includes table counts, financial totals, a checksum of the bundle and a database-write count of zero.

The proposed SQL uses one transaction. For each row it proposes an insert without replacing an existing row, then compares the stored row with the proposed row. A mismatch raises an error so the transaction can be rolled back. An exact match is intended to make a repeated import a no-op. The SQL has not been executed against PostgreSQL, so this behaviour remains unverified on a database.

The generated SQL contains business data. Keep the output with the private local snapshots. Do not run it against a live workspace. A separately approved hosted schema and database verification are required before any import.

## Phase 5A snapshot

The proposal in `data/import-plan-phase5a-20261228` was prepared from the Phase 4 bundle. It contains one client, one invoice, one invoice item and one activity, plus the workspace and settings rows. No database writes occurred.

