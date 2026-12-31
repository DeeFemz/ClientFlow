# Supabase authentication and workspace foundation

ClientFlow uses Supabase Auth for email/password sign-up, sign-in, email confirmation, password recovery, and sign-out when the project URL and publishable key are configured. The session is stored in cookies through `@supabase/ssr` with `SameSite=Lax` and `Secure` on production deployments. The browser SDK must be able to read its session cookies to refresh the session, so protect the app against XSS and never put secret keys in browser code. Protected pages and data APIs validate the user server-side; the Next.js Proxy refreshes the session and provides an early redirect, but is not the only check.

## Configure authentication

1. In Supabase, open the project's API settings and copy the project URL and publishable key into `.env.local`:

   ```text
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
   ```

   A publishable key is intended for use in the browser. Never use a secret or service-role key in client code or a `NEXT_PUBLIC_` variable. `.env.local` is ignored by Git.
2. Set the Supabase Authentication Site URL to the local app origin, normally `http://localhost:3000`.
3. Add these local redirect URLs to Supabase Authentication URL Configuration:
   - `http://localhost:3000/auth/callback*`
4. Add the equivalent callback URL for each deployed app origin, such as `https://app.example.com/auth/callback*`.
5. Enable email/password sign-up and configure Supabase email delivery. Restart Next.js after changing environment variables.

The callback exchanges Supabase's one-time authorization code on the server and stores the resulting session in cookies. Password recovery returns to `/forgot-password` with a recovery session; after changing the password, the current local session is cleared and the user is asked to sign in again. Sign-up stores the name and workspace name as user metadata; metadata is not used as authorization.

## Protected app and API behavior

When Supabase is configured, dashboard, workspace, and account pages require a verified user. The records, business-settings, and task-status APIs independently verify the session and currently return `503` after authentication: the app has not moved its business data from one shared local JSON file to tenant-scoped PostgreSQL tables. This deliberate fail-closed behavior prevents one signed-in account from reading or changing another account's local workspace data.

For the local JSON demo, leave Supabase variables unset while running in development. Production routes fail closed if Supabase configuration is missing.

## Workspace and profile migration

`database/migrations/20261229_auth_workspace_foundation.sql` is a proposed migration, not an applied migration. It creates profiles, workspaces, and workspace memberships; enables RLS; limits profile access to its owner; uses authenticated identity for membership checks; and creates an initial owner workspace from sign-up metadata. Its fixed-search-path `SECURITY DEFINER` functions have execute privileges restricted to the required roles.

Before applying it, inspect the hosted project's schema and migration history using the Supabase SQL Editor or another privileged database connection. The project was probed using only its public REST API; `profiles`, `workspaces`, and `workspace_memberships` each returned HTTP 404. That result cannot distinguish a missing table from a table that is not exposed through PostgREST, so it is not proof that the names are available. The migration deliberately avoids `IF NOT EXISTS` and will fail on a conflicting table rather than silently reuse or overwrite it.

After review, apply the migration in a non-production project first. Then test with two real test users and two workspaces: each user must read only their own profile and memberships; non-members must not read workspace data; members must not change roles; admins must not grant admin/owner; and owners must not remove or demote the owner membership. These hosted RLS checks have not been performed.

Applying this foundation does not migrate business records, add tenant scoping to the existing JSON store, connect the profile UI to the `profiles` table, or implement invitations/membership management. The authenticated business APIs remain unavailable until the business schema, storage, and RLS are migrated and independently verified.

## Business database foundation (prepared, not applied)

The next migration, `database/migrations/20261230_business_database_foundation.sql`, requires the preceding auth/workspace migration. It defines workspace business settings and task statuses, plus clients, projects, tasks, invoices and invoice items, quotations and quotation items, payments, expenses, and activity records. It applies forced RLS to every new business table, scopes policies through active workspace-role checks, and enforces tenant-matched foreign keys.

`GET /api/workspaces` lists the signed-in user's active memberships. `POST /api/workspaces` validates the name and calls the restricted `create_workspace` RPC; the database trigger initializes settings and default task statuses. The record/settings/task-status APIs still do not use the database repository and stay unavailable for hosted Supabase users. No data migration or production deployment is part of this phase.

Before using a test project, inspect its schema and migration history, apply both migrations in order to a disposable environment, and run `database/tests/20261230_business_foundation_rls.test.sql` with pgTAP. This SQL suite has not been run in the current environment. The existing Phase 5A generated import SQL is deliberately untouched and is not approved against the new auth-linked schema.
