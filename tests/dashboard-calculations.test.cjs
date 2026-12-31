/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { summarize } = require("../src/lib/dashboard-calculations.cjs");

test("dashboard totals calculate hosted payment revenue, clients, active projects and outstanding balances", () => {
  const records = [
    { id: "client-1", type: "clients", amount: 0 },
    { id: "client-2", type: "clients", amount: 0 },
    { id: "project-1", type: "projects", amount: 0, status: "Active" },
    { id: "project-2", type: "projects", amount: 0, status: "Completed" },
    { id: "project-3", type: "projects", amount: 0, status: "Cancelled" },
    { id: "invoice-1", type: "invoices", amount: 20000 },
    { id: "invoice-2", type: "invoices", amount: 5000 },
    { id: "payment-1", type: "payments", invoiceId: "invoice-1", amount: 8000 },
    { id: "payment-2", type: "payments", invoiceId: "invoice-1", amount: 2000 },
    { id: "payment-3", type: "payments", invoiceId: "invoice-2", amount: 7000 }
  ];

  assert.deepEqual(summarize(records), {
    revenue: 17000,
    clients: 2,
    activeProjects: 1,
    outstanding: 10000
  });
});
