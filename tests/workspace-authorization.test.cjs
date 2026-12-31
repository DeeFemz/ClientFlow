/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const migrationPath = path.join(__dirname, "..", "database", "migrations", "20261230_business_database_foundation.sql");
const migration = fs.readFileSync(migrationPath, "utf8");

test("workspace authorization rejects malformed IDs before checking membership", async () => {
  const { authorizeWorkspaceMembership, WorkspaceAuthorizationError } =
    await import("../src/lib/supabase/workspace-authorization.ts");
  let lookupCalled = false;

  await assert.rejects(
    authorizeWorkspaceMembership(async () => {
      lookupCalled = true;
      return { data: null, error: null };
    }, "user-1", "not-a-uuid", ["owner"]),
    (error) => error instanceof WorkspaceAuthorizationError && error.status === 400
  );
  assert.equal(lookupCalled, false);
});

test("workspace authorization requires an active membership and an allowed role", async () => {
  const { authorizeWorkspaceMembership, WorkspaceAuthorizationError } =
    await import("../src/lib/supabase/workspace-authorization.ts");
  const id = "123e4567-e89b-42d3-a456-426614174000";

  const role = await authorizeWorkspaceMembership(
    async (userId, workspaceId) => {
      assert.equal(userId, "user-a");
      assert.equal(workspaceId, id);
      return { data: { role: "member", status: "active" }, error: null };
    },
    "user-a",
    id,
    ["owner", "admin", "manager", "member"]
  );
  assert.equal(role, "member");

  await assert.rejects(
    authorizeWorkspaceMembership(
      async () => ({ data: { role: "member", status: "active" }, error: null }),
      "user-a",
      id,
      ["owner", "admin"]
    ),
    (error) => error instanceof WorkspaceAuthorizationError && error.status === 403
  );
  await assert.rejects(
    authorizeWorkspaceMembership(
      async () => ({ data: { role: "owner", status: "suspended" }, error: null }),
      "user-a",
      id,
      ["owner"]
    ),
    (error) => error instanceof WorkspaceAuthorizationError && error.status === 403
  );
});

test("membership lookup failures fail closed", async () => {
  const { authorizeWorkspaceMembership, WorkspaceAuthorizationError } =
    await import("../src/lib/supabase/workspace-authorization.ts");

  await assert.rejects(
    authorizeWorkspaceMembership(
      async () => ({ data: null, error: { message: "database unavailable" } }),
      "user-a",
      "123e4567-e89b-42d3-a456-426614174000",
      ["member"]
    ),
    (error) => error instanceof WorkspaceAuthorizationError && error.status === 503
  );
});

test("business migration enables forced RLS and explicit policies for every business table", () => {
  const tables = [
    "business_settings", "business_task_statuses", "clients", "projects", "tasks",
    "invoices", "invoice_items", "quotations", "quotation_items", "payments",
    "expenses", "activities"
  ];

  for (const table of tables) {
    assert.match(migration, new RegExp(`alter table public\\.${table} enable row level security;`));
    assert.match(migration, new RegExp(`alter table public\\.${table} force row level security;`));
    assert.match(migration, new RegExp(`create policy [a-z_]+ on public\\.${table}`));
  }
});

test("business relationships use composite workspace foreign keys and workspace IDs cannot be moved", () => {
  assert.match(migration, /foreign key \(workspace_id, client_id\)\s+references public\.clients\(workspace_id, id\)/);
  assert.match(migration, /foreign key \(workspace_id, project_id, client_id\)\s+references public\.projects\(workspace_id, id, client_id\)/);
  assert.match(migration, /foreign key \(workspace_id, invoice_id\)\s+references public\.invoices\(workspace_id, id\)/);
  assert.match(migration, /foreign key \(workspace_id, quotation_id\)\s+references public\.quotations\(workspace_id, id\)/);
  assert.match(migration, /create function public\.prevent_workspace_transfer\(\)[\s\S]*new\.workspace_id is distinct from old\.workspace_id/);
});

test("business policies use verified workspace roles, not authentication alone", () => {
  assert.match(migration, /public\.has_workspace_role\(workspace_id, array\['owner', 'admin', 'manager', 'member'\]\)/);
  assert.match(migration, /public\.has_workspace_role\(workspace_id, array\['owner', 'admin', 'manager'\]\)/);
  assert.match(migration, /public\.has_workspace_role\(workspace_id, array\['owner', 'admin'\]\)/);
  assert.match(migration, /set search_path = ''/);
});
