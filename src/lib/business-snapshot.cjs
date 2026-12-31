// Convert an offline, single-workspace business bundle to the shape used by
// the current workspace screens. Normalized columns take precedence over
// legacy_data so later edits are reflected in the screens.
const recordTables = ["clients", "projects", "tasks", "invoices", "quotations", "payments", "expenses"];

function integer(value, field) {
  const number = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isSafeInteger(number) || number < 0) throw new Error("Invalid integer in " + field + ".");
  return number;
}

function decodeBusinessSnapshot(tables) {
  for (const name of ["workspaces", "business_settings", ...recordTables, "invoice_items", "quotation_items", "activities"]) {
    if (!Array.isArray(tables?.[name])) throw new Error("Missing business table: " + name);
  }
  if (tables.workspaces.length !== 1 || tables.business_settings.length !== 1) {
    throw new Error("Expected one workspace and one settings row.");
  }
  const workspace = tables.workspaces[0];
  const settings = tables.business_settings[0];
  function items(table, key, id) {
    return tables[table].filter(row => row[key] === id)
      .sort((a, b) => integer(a.position, "position") - integer(b.position, "position"))
      .map(row => ({ description: row.description, amount: integer(row.amount_minor, "item amount") }));
  }
  const records = recordTables.flatMap(type => tables[type].map(row => {
    const record = {
      ...(row.legacy_data || {}),
      id: row.id, type, name: row.name ?? row.reference,
      detail: row.detail || "", status: row.status,
    };
    if (row.created_at) record.createdAt = row.created_at;
    if (type === "clients") Object.assign(record, { email: row.email, phone: row.phone, notes: row.notes });
    if (type === "projects") Object.assign(record, {
      clientId: row.client_id || "", amount: integer(row.amount_minor, "project amount"),
      progress: integer(row.progress, "progress"), date: row.record_date || ""
    });
    if (type === "tasks") Object.assign(record, {
      projectId: row.project_id || "", priority: row.priority, assignee: row.assignee, date: row.due_date || ""
    });
    if (type === "invoices" || type === "quotations") {
      const invoice = type === "invoices";
      Object.assign(record, {
        clientId: row.client_id || "", projectId: row.project_id || "",
        date: (invoice ? row.due_date : row.record_date) || "",
        subtotal: integer(row.subtotal_minor, "subtotal"),
        taxRateBps: integer(row.tax_rate_bps, "tax rate"),
        taxAmount: integer(row.tax_minor, "tax"), amount: integer(row.total_minor, "total"),
        items: items(invoice ? "invoice_items" : "quotation_items", invoice ? "invoice_id" : "quotation_id", row.id)
      });
    }
    if (type === "payments") Object.assign(record, {
      invoiceId: row.invoice_id, paymentReference: row.payment_reference,
      amount: integer(row.amount_minor, "payment amount"), date: row.paid_date || ""
    });
    if (type === "expenses") Object.assign(record, {
      amount: integer(row.amount_minor, "expense amount"), date: row.record_date || ""
    });
    return record;
  }));
  return {
    version: 1, records,
    invoiceSequence: integer(workspace.invoice_sequence, "invoice sequence"),
    settings: {
      name: settings.business_name, email: settings.email, phone: settings.phone,
      address: settings.address, logo: settings.logo_data_url, currency: settings.currency,
      defaultTaxRateBps: integer(settings.default_tax_rate_bps, "default tax rate"),
      preferredPlan: settings.preferred_plan
    },
    activities: tables.activities.map(row => ({
      ...(row.legacy_data || {}), id: row.id, action: row.action, type: row.record_type,
      recordId: row.record_id || row.legacy_data?.recordId || "", name: row.name, at: row.occurred_at
    }))
  };
}

module.exports = { decodeBusinessSnapshot };
