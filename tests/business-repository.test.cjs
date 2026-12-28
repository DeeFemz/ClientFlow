const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createBusinessRepository } = require("../src/lib/business-repository.cjs");
const { decodeBusinessSnapshot } = require("../src/lib/business-snapshot.cjs");

test("repository supports asynchronous business implementations and propagates errors", async () => {
  const calls = [];
  const repository = createBusinessRepository({
    async read() { return { version: 1, records: [] }; },
    async change(...args) { calls.push(args); throw new Error("Example failure"); },
    async getSettings() { return { name: "Studio" }; },
    async saveSettings(input) { return input; }
  });
  assert.deepEqual(await repository.read(), { version: 1, records: [] });
  assert.deepEqual(await repository.getSettings(), { name: "Studio" });
  assert.deepEqual(await repository.saveSettings({ name: "New" }), { name: "New" });
  await assert.rejects(repository.change("POST", "clients", "", { name: "Client" }), /Example failure/);
  assert.deepEqual(calls, [["POST", "clients", "", { name: "Client" }]]);
});

test("normalised business rows can be read back for workspace screens", async () => {
  const { prepareMigration } = await import("../scripts/migration-model.ts");
  const id = n => "10000000-0000-4000-8000-" + String(n).padStart(12, "0");
  const input = {
    version: 1, settings: { name: "Studio", currency: "NGN", defaultTaxRateBps: 750 },
    invoiceSequence: 4,
    records: [
      { id: id(2), type: "clients", name: "Client", email: "example@example.com" },
      { id: id(3), type: "projects", name: "Project", clientId: id(2), amount: 9000, progress: 35 },
      { id: id(4), type: "tasks", name: "Task", projectId: id(3), priority: "High" },
      { id: id(5), type: "invoices", name: "CF-0004", clientId: id(2), projectId: id(3),
        amount: 10750, subtotal: 10000, taxAmount: 750, taxRateBps: 750,
        items: [{ description: "First", amount: 6000 }, { description: "Second", amount: 4000 }] },
      { id: id(6), type: "quotations", name: "Quote", clientId: id(2), amount: 1000,
        subtotal: 1000, items: [{ description: "Quote work", amount: 1000 }] },
      { id: id(7), type: "payments", name: "Deposit", invoiceId: id(5), amount: 5000, paymentReference: "DEP-1" },
      { id: id(8), type: "expenses", name: "Expense", amount: 200 }
    ],
    activities: [{ id: id(9), action: "Created", type: "clients", recordId: id(2), name: "Client", at: "2026-12-01T12:00:00Z" }]
  };
  const { tables, errors } = prepareMigration(input, id(1));
  assert.deepEqual(errors, []);
  // Simulate values returned as strings by a database driver and edits made
  // after the original legacy snapshot was taken.
  tables.invoices[0].total_minor = "10750";
  tables.clients[0].name = "Updated client";
  tables.invoice_items.reverse();
  const before = JSON.stringify(tables);
  const snapshot = decodeBusinessSnapshot(tables);
  const get = type => snapshot.records.find(r => r.type === type);
  assert.equal(snapshot.settings.name, "Studio");
  assert.equal(snapshot.invoiceSequence, 4);
  assert.equal(get("clients").name, "Updated client");
  assert.equal(get("projects").clientId, id(2));
  assert.equal(get("tasks").priority, "High");
  assert.equal(get("invoices").amount, 10750);
  assert.deepEqual(get("invoices").items.map(i => i.description), ["First", "Second"]);
  assert.equal(get("quotations").items[0].amount, 1000);
  assert.equal(get("payments").invoiceId, id(5));
  assert.equal(get("expenses").amount, 200);
  assert.equal(snapshot.activities[0].recordId, id(2));
  assert.equal(JSON.stringify(tables), before);
});

test("snapshot conversion rejects missing tables and unsafe amounts", async () => {
  assert.throws(() => decodeBusinessSnapshot({}), /Missing business table/);
  const { prepareMigration } = await import("../scripts/migration-model.ts");
  const { tables } = prepareMigration({ version: 1, records: [] }, "10000000-0000-4000-8000-000000000001");
  tables.workspaces[0].invoice_sequence = "9007199254740992";
  assert.throws(() => decodeBusinessSnapshot(tables), /Invalid integer/);
});
