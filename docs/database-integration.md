# Database integration status

## Running application

The Next.js records and settings routes continue to call `src/lib/business-store.cjs`. That module reads and writes the local JSON workspace. The business UI, reports, activity and notifications continue to use the existing data flow.

## Offline preparation

`scripts/migration-model.ts` maps the local workspace into the business tables described by the draft schema. `scripts/import-plan.ts` validates that representation and constructs a proposed data-import script. `scripts/prepare-import.ts` writes the proposal and report to a new local directory.

The proposal preserves record IDs and uses integer minor-unit amounts. It does not change the live data source. The generated SQL is unverified on PostgreSQL.

## Hosted integration

No Supabase client, hosted connection or database migration is active. The draft schema has not been approved for hosted use. The application has not been switched to a hosted database.

The account and workspace-access portions of the requested integration remain outside this implementation. A qualified specialist is needed for that work and its verification before a hosted cutover.

