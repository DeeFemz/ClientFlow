# Preparing a local business-data snapshot

The preparation tool **does not connect to a database**. It creates a new directory containing an exact backup, a validation report and, when validation succeeds, a normalized business bundle. It never overwrites the source or an existing destination.

## Requirements

Use Node.js 22.18 or newer with TypeScript type stripping. Run commands from the `clientflow` directory. Choose a stable UUID for the single source workspace and reuse it when preparing another snapshot of that workspace. A different business needs its own workspace ID.

## Prepare

For example, generate a UUID once with `node -p "require('node:crypto').randomUUID()"`, then use it in the command below. Replace the bracketed values with your paths and UUID.

```powershell
npm run migration:prepare -- --source data/workspace.json --out <new-directory> --workspace-id <workspace-uuid>
```

The destination must not already exist and its parent must exist. The tool reads a snapshot of the source, writes `source.backup.json`, and verifies its SHA-256 checksum against the bytes read. Keep the backup and report with the snapshot. These files contain business information and should be handled as private business records.

A successful run writes `business-bundle.json` and `report.json`. A blocked run writes the backup and report, exits with a nonzero code and does not write a bundle. Invalid command arguments or file-system failures can stop the run earlier. No database writes occur.

## Validation and mapping

Record IDs are preserved as UUIDs. Line-item IDs are derived deterministically from the document ID and line position. Client, project and invoice links are checked, as are duplicate IDs, invoice references, payment references, dates, stored totals, line-item sums and overpayments. Repeated names are reported for review. No records are automatically merged.

The tool retains each original record in `legacy_data` and the complete source in the backup. The report includes counts by target table, warnings and errors. A prepared bundle is a staging artefact, not evidence of a database import.

## Current snapshot

The Phase 4 preparation in `data/migration-prep-phase4-20261228` contains a verified backup and report for the local file at the time it was read. The folder is under the project's ignored data directory. The original file remains in use. If the live workspace changes, prepare a new snapshot in a new directory.

A hosted import and reconciliation have not been performed. Do not use the draft SQL as a hosted deployment. Before a future cutover, the team needs a separately reviewed hosted implementation and a fresh snapshot, followed by comparison of counts, links and financial totals.

