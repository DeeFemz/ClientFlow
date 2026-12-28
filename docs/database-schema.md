# Business schema draft

The draft lives in `database/business-schema.draft.sql`. It describes business data for review and offline migration preparation. It is not a deployable hosted schema.

## Tables

| Table | Purpose and relationships |
| --- | --- |
| workspaces | Workspace identity, display name and legacy invoice sequence |
| business_settings | One settings row per workspace, including contact details, logo data, currency, default tax and plan preference |
| clients | Client contacts and notes, associated with a workspace |
| projects | Projects linked to clients |
| tasks | Tasks with an optional project link |
| invoices | Invoice reference, client, optional project, dates and amounts |
| invoice_items | Ordered invoice lines linked to an invoice |
| quotations | Quotation details and amounts, linked to a client and optional project |
| quotation_items | Ordered quotation lines |
| payments | Recorded payments linked to invoices |
| expenses | Dated business expenses |
| activities | Historical activity entries, including the original record ID where available |

Workspace IDs are included as data fields. The draft's ordinary foreign keys describe relationships and do not establish workspace isolation. Historical activity IDs may refer to records no longer present, so they are retained as identifiers without a foreign key.

Amounts use bigint minor units. The current NGN data uses kobo. Tax rates use integer basis points. The draft includes nonnegative amount checks, document total checks, unique invoice references and item positions, a payment-reference index, and indexes for common relationship and date lookups. The SQL has not been executed against PostgreSQL.

The `legacy_data` column retains the original record for comparison. The backup retains the complete original file. Existing local data has no task comments, attachments, hosted notifications, memberships or invitations to migrate. Browser preferences remain separate. A future model can address those features when their behaviour is defined.

