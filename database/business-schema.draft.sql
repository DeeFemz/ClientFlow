-- OFFLINE DATA MODEL DRAFT. Do not apply to a hosted database.
-- This describes business data only. Account services and access controls are absent.
-- Amounts are integer minor units (kobo for the current NGN workspace).
CREATE TABLE workspaces (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  invoice_sequence bigint NOT NULL DEFAULT 0 CHECK (invoice_sequence >= 0)
);
CREATE TABLE business_settings (
  workspace_id uuid PRIMARY KEY REFERENCES workspaces(id),
  business_name text NOT NULL,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  logo_data_url text NOT NULL DEFAULT '',
  currency text NOT NULL,
  default_tax_rate_bps integer NOT NULL CHECK (default_tax_rate_bps BETWEEN 0 AND 10000),
  preferred_plan text NOT NULL
);
CREATE TABLE clients (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  name text NOT NULL,
  detail text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL,
  created_at timestamptz,
  legacy_data jsonb NOT NULL
);
CREATE TABLE projects (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  client_id uuid NOT NULL REFERENCES clients(id),
  name text NOT NULL,
  detail text NOT NULL DEFAULT '',
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  status text NOT NULL,
  progress integer NOT NULL CHECK (progress BETWEEN 0 AND 100),
  record_date date,
  created_at timestamptz,
  legacy_data jsonb NOT NULL
);
CREATE TABLE tasks (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  project_id uuid REFERENCES projects(id),
  name text NOT NULL,
  detail text NOT NULL DEFAULT '',
  status text NOT NULL,
  priority text NOT NULL,
  assignee text NOT NULL DEFAULT '',
  due_date date,
  created_at timestamptz,
  legacy_data jsonb NOT NULL
);
CREATE TABLE invoices (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  client_id uuid NOT NULL REFERENCES clients(id),
  project_id uuid REFERENCES projects(id),
  reference text NOT NULL,
  detail text NOT NULL DEFAULT '',
  status text NOT NULL,
  due_date date,
  subtotal_minor bigint NOT NULL CHECK (subtotal_minor >= 0),
  tax_rate_bps integer NOT NULL CHECK (tax_rate_bps BETWEEN 0 AND 10000),
  tax_minor bigint NOT NULL CHECK (tax_minor >= 0),
  total_minor bigint NOT NULL CHECK (total_minor > 0),
  created_at timestamptz,
  legacy_data jsonb NOT NULL,
  UNIQUE (workspace_id, reference),
  CHECK (subtotal_minor + tax_minor = total_minor)
);
CREATE TABLE invoice_items (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  invoice_id uuid NOT NULL REFERENCES invoices(id),
  position integer NOT NULL CHECK (position >= 0),
  description text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  UNIQUE (invoice_id, position)
);
CREATE TABLE quotations (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  client_id uuid NOT NULL REFERENCES clients(id),
  project_id uuid REFERENCES projects(id),
  reference text NOT NULL,
  detail text NOT NULL DEFAULT '',
  status text NOT NULL,
  record_date date,
  subtotal_minor bigint NOT NULL CHECK (subtotal_minor >= 0),
  tax_rate_bps integer NOT NULL CHECK (tax_rate_bps BETWEEN 0 AND 10000),
  tax_minor bigint NOT NULL CHECK (tax_minor >= 0),
  total_minor bigint NOT NULL CHECK (total_minor >= 0),
  created_at timestamptz,
  legacy_data jsonb NOT NULL,
  CHECK (subtotal_minor + tax_minor = total_minor)
);
CREATE TABLE quotation_items (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  quotation_id uuid NOT NULL REFERENCES quotations(id),
  position integer NOT NULL CHECK (position >= 0),
  description text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  UNIQUE (quotation_id, position)
);
CREATE TABLE payments (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  invoice_id uuid NOT NULL REFERENCES invoices(id),
  name text NOT NULL,
  detail text NOT NULL DEFAULT '',
  status text NOT NULL,
  payment_reference text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  paid_date date,
  created_at timestamptz,
  legacy_data jsonb NOT NULL
);
CREATE UNIQUE INDEX payments_reference_per_invoice ON payments (invoice_id, lower(payment_reference)) WHERE payment_reference <> '';
CREATE TABLE expenses (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  name text NOT NULL,
  detail text NOT NULL DEFAULT '',
  status text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  record_date date,
  created_at timestamptz,
  legacy_data jsonb NOT NULL
);
CREATE TABLE activities (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  action text NOT NULL,
  record_type text NOT NULL,
  record_id uuid,
  name text NOT NULL,
  occurred_at timestamptz NOT NULL,
  legacy_data jsonb NOT NULL
);
CREATE INDEX clients_workspace ON clients(workspace_id);
CREATE INDEX projects_workspace_client ON projects(workspace_id,client_id);
CREATE INDEX tasks_workspace_due ON tasks(workspace_id,due_date);
CREATE INDEX tasks_project ON tasks(project_id);
CREATE INDEX invoices_workspace_due ON invoices(workspace_id,due_date);
CREATE INDEX invoices_client ON invoices(client_id);
CREATE INDEX invoices_project ON invoices(project_id);
CREATE INDEX quotations_workspace ON quotations(workspace_id);
CREATE INDEX quotations_client ON quotations(client_id);
CREATE INDEX quotations_project ON quotations(project_id);
CREATE INDEX payments_workspace_date ON payments(workspace_id,paid_date);
CREATE INDEX payments_invoice ON payments(invoice_id);
CREATE INDEX expenses_workspace_date ON expenses(workspace_id,record_date);
CREATE INDEX activities_workspace_time ON activities(workspace_id,occurred_at);

