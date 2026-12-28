# Database architecture and current data flow

## Current application

ClientFlow uses Next.js App Router pages and React client components. The business workspace fetches `/api/records` and `/api/settings`. These routes call `src/lib/business-store.cjs`, which reads and writes one JSON file. The default is `data/workspace.json`. The optional `CLIENTFLOW_DATA_FILE` environment variable changes the path used by the store.

The file contains a version, a flat records array, optional activities, business settings and an invoice sequence. Record types share an ID, name, status and other fields. Links use clientId, projectId and invoiceId. The application stores amounts as integer minor units, with tax rates in basis points.

## Module flows

| Module | Current data flow |
| --- | --- |
| Dashboard | Reads records and activities, totals payments and invoice balances, and displays projects and tasks. |
| Clients | Creates and edits client records through the records API. Client detail views collect linked projects, invoices and payments. |
| Projects | Stores a clientId, progress and date. Tasks and documents can link to a project. |
| Tasks | Stores an optional projectId, due date, priority and assignee text. |
| Invoices | Stores client and optional project links, line items, subtotal, tax and total. Payments refer to the invoice. |
| Quotations | Uses client and optional project links and line-item amounts. |
| Payments | Stores an invoiceId, amount and reference. The local store checks the recorded outstanding balance and duplicate references. |
| Expenses | Stores amount and date in the records collection. |
| Reports | `reporting.cjs` computes selected-year receipts and expenses, current outstanding balances and project totals from records. |
| Calendar | Lists dated tasks and projects from the records collection. |
| Notifications | `workspace-discovery.cjs` derives reminders from tasks, unpaid invoices and recorded activities. Read state is browser-local. |
| Business settings | The settings API reads and writes the business settings in the same JSON file. Plan selection is a local preference. |
| Account profile | `local-preferences.ts` stores profile and display preferences in the browser. This is not a hosted account. |

## Phase 4 deliverable

The SQL file in `database/business-schema.draft.sql` is an **offline business-data model**. The preparation tool creates a normalized JSON bundle matching its columns and a byte-for-byte backup. The running application continues to use the local JSON store.

No hosted database connection, account service, storage buckets, database policies or tenant isolation have been implemented. The draft has no access controls and must not be applied to a hosted project. A production cutover requires a separate architecture and implementation review. No existing records have been moved or removed.

