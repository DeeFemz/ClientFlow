import type { SupabaseClient } from "@supabase/supabase-js";
import { decodeBusinessSnapshot } from "../business-snapshot.cjs";
import { defaultBusinessSettings, type BusinessSettings } from "../business-settings.ts";

const recordTypes = ["clients", "projects", "tasks", "invoices", "quotations", "payments", "expenses"] as const;
type RecordType = (typeof recordTypes)[number];
type BusinessRecord = Record<string, unknown> & { id: string; type: RecordType; name: string };
type BusinessSnapshot = {
  version: number;
  records: BusinessRecord[];
  settings: BusinessSettings;
  invoiceSequence: number;
  activities: Record<string, unknown>[];
  taskStatuses: string[];
};
type RepositoryError = Error & { status: number };

function fail(message: string, status = 400): never {
  const error = new Error(message) as RepositoryError;
  error.status = status;
  throw error;
}

function throwDatabaseError(error: { message: string; code?: string } | null) {
  if (!error) return;
  if (["PGRST202", "PGRST204", "PGRST205", "42P01", "42703", "42883"].includes(error.code ?? "")) {
    fail("Business records remain unavailable until the required Supabase migrations are applied.", 503);
  }
  if (error.code === "23505") fail("A record with these details already exists.", 409);
  if (error.code === "23503") fail("This record is linked to other records. Review its relationships first.", 409);
  if (error.code === "23514" && error.message.includes("Payment exceeds")) fail("Payment exceeds the outstanding balance.", 409);
  if (error.code === "23514" && error.message.includes("Invoice total cannot")) fail("Invoice amount cannot be below recorded payments.", 409);
  if (error.code === "23514") fail("The requested change conflicts with a workspace data constraint.", 409);
  if (error.code === "22023") fail("The request contains invalid business data.");
  if (error.code === "P0002") fail("Record not found.", 404);
  if (error.code === "42501" || error.code === "PGRST301") fail("Your workspace role cannot perform this action.", 403);
  fail("The hosted business data could not be saved. Check that the reviewed Supabase migrations are applied.", 503);
}

function safeInteger(value: unknown, label: string, minimum = 0, maximum = Number.MAX_SAFE_INTEGER) {
  const number = Number(value ?? 0);
  if (!Number.isSafeInteger(number) || number < minimum || number > maximum) {
    fail(`Enter a valid ${label}.`);
  }
  return number;
}

function text(value: unknown, label: string, maximum: number, required = false) {
  const result = String(value ?? "").trim().slice(0, maximum);
  if (required && !result) fail(`${label} is required.`);
  return result;
}

function asRows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value as Record<string, unknown>[] : [];
}

function settingsFromRow(row: Record<string, unknown>): BusinessSettings {
  return {
    name: String(row.business_name ?? defaultBusinessSettings.name),
    email: String(row.email ?? ""),
    phone: String(row.phone ?? ""),
    address: String(row.address ?? ""),
    logo: String(row.logo_data_url ?? ""),
    currency: "NGN",
    defaultTaxRateBps: Number(row.default_tax_rate_bps ?? 0),
    preferredPlan: (row.preferred_plan ?? "free") as BusinessSettings["preferredPlan"]
  };
}

export function createSupabaseBusinessRepository(
  client: SupabaseClient,
  workspaceId: string
) {
  async function rows(table: string, order: string) {
    const all: Record<string, unknown>[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await client
        .from(table)
        .select("*")
        .eq("workspace_id", workspaceId)
        .order(order, { ascending: true })
        .range(offset, offset + 999);
      throwDatabaseError(error);
      const page = asRows(data);
      all.push(...page);
      if (page.length < 1000) return all;
    }
  }

  async function snapshot(): Promise<BusinessSnapshot> {
    const [
      workspaceResult, settingsResult, taskStatuses, clients, projects, tasks,
      invoices, invoiceItems, quotations, quotationItems, payments, expenses, activities
    ] = await Promise.all([
      client.from("workspaces").select("id,invoice_sequence").eq("id", workspaceId).single(),
      client.from("business_settings").select("*").eq("workspace_id", workspaceId).single(),
      rows("business_task_statuses", "position"),
      rows("clients", "created_at"),
      rows("projects", "created_at"),
      rows("tasks", "created_at"),
      rows("invoices", "created_at"),
      rows("invoice_items", "position"),
      rows("quotations", "created_at"),
      rows("quotation_items", "position"),
      rows("payments", "created_at"),
      rows("expenses", "created_at"),
      rows("activities", "occurred_at")
    ]);
    throwDatabaseError(workspaceResult.error);
    throwDatabaseError(settingsResult.error);
    if (!workspaceResult.data || !settingsResult.data) {
      fail("Workspace business data is not initialized. Apply the reviewed Supabase migrations first.", 503);
    }
    const settings = settingsResult.data as Record<string, unknown>;
    const tables = {
      workspaces: [workspaceResult.data],
      business_settings: [settings],
      business_task_statuses: taskStatuses,
      clients, projects, tasks, invoices, invoice_items: invoiceItems,
      quotations, quotation_items: quotationItems, payments, expenses, activities
    };
    const decoded = decodeBusinessSnapshot(tables);
    return {
      ...decoded,
      settings: settingsFromRow(settings),
      taskStatuses: taskStatuses.map(row => String(row.name))
    } as BusinessSnapshot;
  }

  function toRow(record: BusinessRecord) {
    const common = {
      name: record.name,
      detail: String(record.detail ?? ""),
      status: String(record.status ?? "Active"),
      legacy_data: record
    };
    switch (record.type) {
      case "clients":
        return {
          ...common,
          email: String(record.email ?? ""),
          phone: String(record.phone ?? ""),
          notes: String(record.notes ?? "")
        };
      case "projects":
        return {
          ...common,
          client_id: String(record.clientId ?? ""),
          amount_minor: safeInteger(record.amount, "project amount"),
          progress: safeInteger(record.progress, "project progress", 0, 100),
          record_date: record.date || null
        };
      case "tasks":
        return {
          ...common,
          project_id: record.projectId || null,
          parent_task_id: record.parentTaskId || null,
          priority: String(record.priority ?? "Medium"),
          assignee: String(record.assignee ?? ""),
          start_date: record.startDate || null,
          due_date: record.date || null,
          estimated_minutes: safeInteger(record.estimatedMinutes, "estimate minutes", 0, 1000000),
          actual_minutes: safeInteger(record.actualMinutes, "actual minutes", 0, 1000000),
          archived: Boolean(record.archived),
          checklist: Array.isArray(record.checklist) ? record.checklist : [],
          comments: Array.isArray(record.comments) ? record.comments : []
        };
      case "invoices":
      case "quotations": {
        const isInvoice = record.type === "invoices";
        const items = Array.isArray(record.items) ? record.items as Record<string, unknown>[] : [];
        const subtotal = safeInteger(record.subtotal, "subtotal");
        const taxRateBps = safeInteger(record.taxRateBps, "tax rate", 0, 10000);
        const taxAmount = safeInteger(record.taxAmount, "tax");
        const total = safeInteger(record.amount, "total");
        return {
          detail: String(record.detail ?? ""),
          status: String(record.status ?? "Active"),
          legacy_data: record,
          reference: record.name,
          client_id: String(record.clientId ?? ""),
          project_id: record.projectId || null,
          [isInvoice ? "due_date" : "record_date"]: record.date || null,
          subtotal_minor: subtotal,
          tax_rate_bps: taxRateBps,
          tax_minor: taxAmount,
          total_minor: total,
          _items: items
        };
      }
      case "payments":
        return {
          ...common,
          invoice_id: String(record.invoiceId ?? ""),
          payment_reference: String(record.paymentReference ?? ""),
          amount_minor: safeInteger(record.amount, "payment amount"),
          paid_date: record.date || null
        };
      case "expenses":
        return {
          ...common,
          amount_minor: safeInteger(record.amount, "expense amount"),
          record_date: record.date || null
        };
    }
  }

  return {
    async read() {
      const data = await snapshot();
      return {
        version: data.version,
        records: data.records,
        activities: data.activities,
        taskStatuses: data.taskStatuses,
        invoiceSequence: data.invoiceSequence
      };
    },
    async getSettings() {
      const { data, error } = await client.from("business_settings")
        .select("*").eq("workspace_id", workspaceId).single();
      throwDatabaseError(error);
      if (!data) fail("Workspace business settings are not initialized.", 503);
      return settingsFromRow(data as Record<string, unknown>);
    },
    async saveSettings(input: unknown) {
      if (!input || typeof input !== "object") fail("Business settings are required.");
      const value = input as Partial<BusinessSettings>;
      const name = text(value.name, "Business name", 160, true);
      const rate = safeInteger(value.defaultTaxRateBps, "tax rate", 0, 10000);
      const logo = String(value.logo ?? "");
      if (logo.length > 750000 || (logo && !/^data:image\/(png|jpeg|webp);base64,/.test(logo))) {
        fail("Choose a PNG, JPEG or WebP logo under 500 KB.");
      }
      const preferredPlan = value.preferredPlan ?? defaultBusinessSettings.preferredPlan;
      if (!["free", "starter", "professional", "business"].includes(preferredPlan)) {
        fail("Choose a valid plan preference.");
      }
      const { data, error } = await client.from("business_settings").update({
        business_name: name,
        email: text(value.email, "Email", 254),
        phone: text(value.phone, "Phone", 60),
        address: String(value.address ?? "").slice(0, 1000),
        logo_data_url: logo,
        currency: "NGN",
        default_tax_rate_bps: rate,
        preferred_plan: preferredPlan
      }).eq("workspace_id", workspaceId).select("*").single();
      throwDatabaseError(error);
      if (!data) fail("Business settings were not updated.", 503);
      return settingsFromRow(data as Record<string, unknown>);
    },
    async getTaskStatuses() {
      const { data, error } = await client.from("business_task_statuses")
        .select("name").eq("workspace_id", workspaceId).order("position", { ascending: true });
      throwDatabaseError(error);
      return asRows(data).map(row => String(row.name));
    },
    async saveTaskStatuses(input: unknown) {
      if (!Array.isArray(input)) fail("Provide task status names.");
      const statuses = [...new Set(input.map(value => String(value).trim()).filter(Boolean))];
      if (statuses.length < 2 || statuses.length > 12 || statuses.some(value => value.length > 40)) {
        fail("Use 2 to 12 task statuses, each up to 40 characters.");
      }
      const tasks = await rows("tasks", "created_at");
      const used = new Set(tasks.map(task => String(task.status)));
      if ([...used].some(status => !statuses.includes(String(status)))) {
        fail("Keep every status currently used by a task.");
      }
      const { data: savedStatuses, error } = await client.rpc("save_business_task_statuses", {
        target_workspace_id: workspaceId,
        status_names: statuses
      });
      throwDatabaseError(error);
      if (!Array.isArray(savedStatuses)) fail("Task statuses were not saved.", 503);
      return savedStatuses.map(String);
    },
    async change(method: string, typeValue: string, id: string, input: unknown) {
      if (!recordTypes.includes(typeValue as RecordType)) fail("Unknown record type.", 404);
      if (!input || typeof input !== "object" || Array.isArray(input)) fail("A valid record is required.");
      const type = typeValue as RecordType;
      const data = await snapshot();
      const previous = data.records.find(record => record.type === type && record.id === id);
      if (method !== "POST" && !previous) fail("Record not found.", 404);
      if (method === "DELETE") {
        const linked = data.records.some(record => record.id !== id &&
          [record.clientId, record.projectId, record.invoiceId, record.parentTaskId].includes(id));
        if (linked) fail("This record is linked to other records. Remove the linked records first.");
        const { error } = await client.from(type).delete().eq("workspace_id", workspaceId).eq("id", id);
        throwDatabaseError(error);
        return this.read();
      }
      if (method !== "POST" && method !== "PATCH") fail("Unsupported action.", 405);

      const body = input as Record<string, unknown>;
      const value = { ...(previous ?? {}), ...body } as BusinessRecord;
      value.id = previous?.id ?? crypto.randomUUID();
      value.type = type;
      value.name = text(value.name, "Name", 160, type !== "invoices" || method !== "POST");
      value.detail = String(value.detail ?? "").slice(0, 2000);
      value.status = text(value.status, "Status", 40) || (type === "tasks" ? data.taskStatuses[0] : "Active");
      if (value.date && !/^\d{4}-\d{2}-\d{2}$/.test(String(value.date))) fail("Enter a valid date.");
      const find = (recordId: unknown, recordType: RecordType) =>
        data.records.some(record => record.id === String(recordId ?? "") && record.type === recordType);
      if (value.clientId && !find(value.clientId, "clients")) fail("Choose an existing client.");
      if (value.projectId && !find(value.projectId, "projects")) fail("Choose an existing project.");
      if (value.invoiceId && !find(value.invoiceId, "invoices")) fail("Choose an existing invoice.");
      if (["projects", "invoices", "quotations"].includes(type) && !value.clientId) fail("Choose a client.");

      let items: Record<string, unknown>[] = [];
      if (type === "invoices" || type === "quotations") {
        if (body.items !== undefined && !Array.isArray(body.items)) fail("Line items are invalid.");
        items = Array.isArray(value.items) ? value.items as Record<string, unknown>[] : [];
        if (!items.length || items.some(item => !String(item.description ?? "").trim() ||
          !Number.isSafeInteger(Number(item.amount)) || Number(item.amount) <= 0)) {
          fail("Add a description and positive amount for each line.");
        }
        const subtotal = items.reduce((sum, item) => sum + Number(item.amount), 0);
        if (!Number.isSafeInteger(subtotal)) fail("Document subtotal is too large.");
        const taxRateBps = safeInteger(value.taxRateBps, "tax rate", 0, 10000);
        const taxAmount = Math.round(subtotal * taxRateBps / 10000);
        value.subtotal = subtotal;
        value.taxRateBps = taxRateBps;
        value.taxAmount = taxAmount;
        value.amount = subtotal + taxAmount;
        if (!Number.isSafeInteger(value.amount) || (type === "invoices" && Number(value.amount) <= 0)) {
          fail("Document total is invalid.");
        }
      } else {
        value.amount = safeInteger(value.amount, `${type} amount`);
      }
      if (type === "tasks") {
        if (!["Low", "Medium", "High", "Urgent"].includes(String(value.priority ?? "Medium"))) fail("Choose a valid task priority.");
        value.priority = value.priority ?? "Medium";
        if (!data.taskStatuses.includes(String(value.status))) fail("Choose a configured task status.");
        value.estimatedMinutes = safeInteger(value.estimatedMinutes, "estimate minutes", 0, 1000000);
        value.actualMinutes = safeInteger(value.actualMinutes, "actual minutes", 0, 1000000);
        if (value.checklist !== undefined && !Array.isArray(value.checklist)) fail("Checklist data is invalid.");
        if (value.comments !== undefined && !Array.isArray(value.comments)) fail("Discussion data is invalid.");
        value.checklist = ((value.checklist ?? []) as Record<string, unknown>[])
          .slice(0, 40)
          .map(item => ({
            id: String(item.id || crypto.randomUUID()),
            text: String(item.text ?? "").trim().slice(0, 180),
            done: Boolean(item.done)
          }))
          .filter(item => item.text);
        value.comments = ((value.comments ?? []) as Record<string, unknown>[])
          .slice(-200)
          .map(item => ({
            id: String(item.id || crypto.randomUUID()),
            text: String(item.text ?? "").trim().slice(0, 2000),
            at: String(item.at || new Date().toISOString())
          }))
          .filter(item => item.text);
      }
      if (type === "projects") value.progress = value.status === "Completed" ? 100 : safeInteger(value.progress, "project progress", 0, 100);
      if (type === "clients") {
        value.email = String(value.email ?? "").slice(0, 254);
        value.phone = String(value.phone ?? "").slice(0, 60);
        value.notes = String(value.notes ?? "").slice(0, 2000);
      }
      if (type === "payments") {
        const invoice = data.records.find(record => record.type === "invoices" && record.id === String(value.invoiceId ?? ""));
        if (!invoice) fail("Choose an invoice and enter a payment amount.");
        value.paymentReference = text(value.paymentReference, "Payment reference", 160, true);
        if (Number(value.amount) <= 0) fail("Choose an invoice and enter a payment amount.");
        const paid = data.records.filter(record => record.type === "payments" &&
          record.invoiceId === value.invoiceId && record.id !== value.id)
          .reduce((sum, record) => sum + Number(record.amount ?? 0), 0);
        if (paid + Number(value.amount) > Number(invoice.amount)) fail("Payment exceeds the outstanding balance.");
      }
      if (type === "invoices") {
        const paid = data.records.filter(record => record.type === "payments" && record.invoiceId === value.id)
          .reduce((sum, record) => sum + Number(record.amount ?? 0), 0);
        if (Number(value.amount) < paid) fail("Invoice amount cannot be below recorded payments.");
        if (method === "POST" && !String(body.name ?? "").trim()) {
          const { data: sequence, error } = await client.rpc("next_business_invoice_sequence", {
            target_workspace_id: workspaceId
          });
          throwDatabaseError(error);
          if (!Number.isSafeInteger(Number(sequence)) || Number(sequence) < 1) {
            fail("An invoice reference could not be allocated.", 503);
          }
          value.name = `CF-${String(sequence).padStart(4, "0")}`;
        }
      }

      const row = toRow(value);
      const childItems = (row as Record<string, unknown>)._items as Record<string, unknown>[] | undefined;
      delete (row as Record<string, unknown>)._items;
      let saved: Record<string, unknown> | null = null;
      if (childItems) {
        const { data: documentId, error } = await client.rpc("save_business_document", {
          target_workspace_id: workspaceId,
          document_type: type,
          target_document_id: previous?.id ?? null,
          document: row,
          line_items: childItems.map(item => ({
            description: text(item.description, "Line description", 200, true),
            amount_minor: safeInteger(item.amount, "line amount", 1)
          }))
        });
        throwDatabaseError(error);
        if (typeof documentId !== "string") fail("The document could not be saved.", 503);
        value.id = documentId;
      } else if (previous) {
        const { data: updated, error } = await client.from(type).update(row).eq("workspace_id", workspaceId)
          .eq("id", value.id).select("*").single();
        throwDatabaseError(error);
        saved = updated as Record<string, unknown> | null;
      } else {
        const { data: inserted, error } = await client.from(type)
          .insert({ ...row, workspace_id: workspaceId })
          .select("*").single();
        throwDatabaseError(error);
        saved = inserted as Record<string, unknown> | null;
      }
      if (!childItems) {
        if (!saved) fail("The record could not be saved.", 503);
        value.id = String(saved.id);
      }
      return this.read();
    }
  };
}
