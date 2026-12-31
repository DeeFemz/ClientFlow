/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const supportMigration = fs.readFileSync(
  path.join(__dirname, "..", "supabase", "migrations", "20261231000000_business_repository_support.sql"),
  "utf8"
);
const databaseMigration = fs.readFileSync(
  path.join(__dirname, "..", "database", "migrations", "20261231_business_repository_support.sql"),
  "utf8"
);
const id = () => randomUUID();

function fakeSupabase() {
  const workspaceId = id();
  const recordTables = ["clients", "projects", "tasks", "invoices", "quotations", "payments", "expenses"];
  const tables = {
    workspaces: [{ id: workspaceId, invoice_sequence: 0 }],
    business_settings: [{
      workspace_id: workspaceId, business_name: "Stage Demo", email: "", phone: "",
      address: "", logo_data_url: "", currency: "NGN", default_tax_rate_bps: 0,
      preferred_plan: "free"
    }],
    business_task_statuses: ["To do", "In progress", "Blocked", "Completed"]
      .map((name, position) => ({ workspace_id: workspaceId, name, position })),
    clients: [], projects: [], tasks: [], invoices: [], invoice_items: [],
    quotations: [], quotation_items: [], payments: [], expenses: [], activities: []
  };
  function recordActivity(table, record, action, deleted = false) {
    tables.activities.push({
      id: id(), created_at: new Date().toISOString(), workspace_id: workspaceId,
      action, record_type: table, record_id: deleted ? null : record.id,
      name: record.name || record.reference,
      legacy_data: {
        recordId: record.id,
        clientId: record.client_id || "",
        projectId: record.project_id || ""
      },
      occurred_at: new Date().toISOString()
    });
  }
  class Query {
    constructor(table) { this.table = table; this.filters = []; this.action = "select"; }
    select() { return this; }
    eq(column, value) { this.filters.push(row => row[column] === value); return this; }
    order(column) { this.sortColumn = column; return this; }
    range(start, end) { this.page = [start, end]; return this; }
    single() { this.one = true; return this; }
    insert(value) { this.action = "insert"; this.value = value; return this; }
    update(value) { this.action = "update"; this.value = value; return this; }
    delete() { this.action = "delete"; return this; }
    then(resolve, reject) { return this.execute().then(resolve, reject); }
    async execute() {
      const source = tables[this.table] || [];
      const matches = row => this.filters.every(filter => filter(row));
      let data;
      if (this.action === "insert") {
        data = (Array.isArray(this.value) ? this.value : [this.value]).map(value => ({
          id: id(), created_at: new Date().toISOString(), ...value
        }));
        source.push(...data);
        if (recordTables.includes(this.table)) data.forEach(row => recordActivity(this.table, row, "Created"));
      } else if (this.action === "update") {
        data = source.filter(matches);
        for (const row of data) Object.assign(row, this.value);
        if (recordTables.includes(this.table)) data.forEach(row => recordActivity(this.table, row, "Updated"));
      } else if (this.action === "delete") {
        data = source.filter(matches);
        tables[this.table] = source.filter(row => !matches(row));
        if (recordTables.includes(this.table)) data.forEach(row => recordActivity(this.table, row, "Deleted", true));
      } else {
        data = source.filter(matches);
      }
      if (this.sortColumn) data = data.slice().sort((a, b) => String(a[this.sortColumn] ?? "").localeCompare(String(b[this.sortColumn] ?? "")));
      if (this.page) data = data.slice(this.page[0], this.page[1] + 1);
      if (this.one) {
        if (data.length !== 1) return { data: null, error: { code: "PGRST116", message: "Expected exactly one row." } };
        data = data[0];
      }
      return { data, error: null };
    }
  }
  const client = {
    from(table) { return new Query(table); },
    async rpc(name, args) {
      if (name === "next_business_invoice_sequence") {
        assert.equal(args.target_workspace_id, workspaceId);
        tables.workspaces[0].invoice_sequence += 1;
        return { data: tables.workspaces[0].invoice_sequence, error: null };
      }
      assert.equal(name, "save_business_document");
      assert.equal(args.target_workspace_id, workspaceId);
      const { document_type, target_document_id, document, line_items } = args;
      const table = document_type;
      const row = target_document_id
        ? tables[table].find(record => record.id === target_document_id)
        : { id: id(), created_at: new Date().toISOString() };
      Object.assign(row, document, { id: row.id, workspace_id: workspaceId });
      if (!target_document_id) tables[table].push(row);
      const itemTable = document_type === "invoices" ? "invoice_items" : "quotation_items";
      const parent = document_type === "invoices" ? "invoice_id" : "quotation_id";
      tables[itemTable] = tables[itemTable].filter(item => item[parent] !== row.id);
      tables[itemTable].push(...line_items.map((item, position) => ({
        id: id(), created_at: new Date().toISOString(), workspace_id: workspaceId,
        [parent]: row.id, position, description: item.description, amount_minor: item.amount_minor
      })));
      recordActivity(table, row, target_document_id ? "Updated" : "Created");
      return { data: row.id, error: null };
    }
  };
  return { client, tables, workspaceId };
}

test("hosted repository invoice sequencing is atomic and restricted to workspace staff", () => {
  assert.equal(supportMigration, databaseMigration);
  assert.match(supportMigration, /create function public\.next_business_invoice_sequence\(target_workspace_id uuid\)/);
  assert.match(supportMigration, /security definer\s+set search_path = ''/);
  assert.match(supportMigration, /public\.has_workspace_role\([\s\S]*array\['owner', 'admin', 'manager'\]/);
  assert.match(supportMigration, /set invoice_sequence = greatest\(invoice_sequence, highest_reference\) \+ 1/);
  assert.match(supportMigration, /revoke all on function public\.next_business_invoice_sequence\(uuid\) from public, anon/);
  assert.match(supportMigration, /grant execute on function public\.next_business_invoice_sequence\(uuid\) to authenticated/);
  assert.match(supportMigration, /create function public\.save_business_document\(/);
  assert.match(supportMigration, /create trigger clients_record_activity after insert or update or delete/);
  assert.match(supportMigration, /create function public\.save_business_task_statuses\(/);
  assert.match(supportMigration, /create trigger payments_enforce_invoice_balance/);
  assert.match(supportMigration, /create trigger invoices_enforce_paid_total/);
  assert.match(supportMigration, /target_workspace_id[\s\S]*not public\.has_workspace_role\([\s\S]*array\['owner', 'admin'\]/);
});

test("Supabase repository persists fictional clients, invoices, line items and activity across instances", async () => {
  const { createSupabaseBusinessRepository } = await import("../src/lib/supabase/business-repository.ts");
  const db = fakeSupabase();
  const firstRepository = createSupabaseBusinessRepository(db.client, db.workspaceId);
  const created = await firstRepository.change("POST", "clients", "", {
    name: "Fictional Staging Client",
    email: "stage@example.test"
  });
  const client = created.records.find(record => record.type === "clients");
  assert.ok(client);

  await firstRepository.change("POST", "invoices", "", {
    clientId: client.id,
    items: [{ description: "Staging design work", amount: 10000 }],
    taxRateBps: 750
  });

  const nextRepository = createSupabaseBusinessRepository(db.client, db.workspaceId);
  const persisted = await nextRepository.read();
  const invoice = persisted.records.find(record => record.type === "invoices");
  assert.equal(persisted.records.find(record => record.id === client.id).email, "stage@example.test");
  assert.equal(invoice.name, "CF-0001");
  assert.equal(invoice.subtotal, 10000);
  assert.equal(invoice.amount, 10750);
  assert.deepEqual(invoice.items, [{ description: "Staging design work", amount: 10000 }]);
  assert.equal(persisted.activities.length, 2);
  assert.equal(persisted.activities[1].recordId, invoice.id);
});
