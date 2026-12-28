# ClientFlow development status

## Current architecture

The primary app is Next.js with React and TypeScript. Its record API uses a local JSON file, with monetary values stored in kobo. The workspace currently represents one business. The standalone Node server remains available as a local alternative.

## Local business workflows

- Clients have contact details, notes and linked-record profiles.
- Projects have budgets, dates, status and progress.
- Tasks have priorities, assignee names, dates and status filters.
- Invoices and quotations support line items and a user-entered tax rate. New invoices can receive an automatically assigned reference.
- Payments support partial balances and a reference to detect duplicate entries on the same invoice.
- Reports summarize recorded receipts and expenses by month and year. Client balances and project invoiced totals are all-time figures.
- Business settings include contact details, a logo and a default tax rate. Currency remains NGN.
- Plan comparison records a preference only. It does not start a subscription or collect payment.

## Open decisions and work

Hosted storage and account onboarding remain separate milestones. A qualified specialist must handle the requested cybersecurity work before any public launch.

Paid-plan currency, feature entitlements and usage limits need product-owner approval. Billing provider, email provider and sender details also remain to be confirmed. No billing or email delivery is connected.

Currency changes and migration of existing amounts need a product decision. PDF output currently uses the browser print/save dialog. Team functionality, automated notifications, online payment collection and account pages remain unfinished.

## Checks

Run `npm test`, `npm run lint` and `npm run build`. The lint command currently performs TypeScript checking. The production build may report filesystem-tracing warnings for the local record store. The local file store requires a persistent writable filesystem.
