-- Business database foundation. Requires 20261229_auth_workspace_foundation.sql.
-- Review against the target project's migration history before applying.
-- This migration does not import local JSON data or enable business CRUD APIs.
begin;

alter table public.workspaces
  add column invoice_sequence bigint not null default 0
    check (invoice_sequence >= 0);

create table public.business_settings (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  business_name text not null default 'My business' check (length(btrim(business_name)) between 1 and 160),
  email text not null default '' check (length(email) <= 254),
  phone text not null default '' check (length(phone) <= 60),
  address text not null default '' check (length(address) <= 1000),
  logo_data_url text not null default '' check (
    length(logo_data_url) <= 750000
    and (logo_data_url = '' or logo_data_url ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$')
  ),
  currency text not null default 'NGN' check (currency ~ '^[A-Z]{3}$'),
  default_tax_rate_bps integer not null default 0 check (default_tax_rate_bps between 0 and 10000),
  preferred_plan text not null default 'free' check (preferred_plan in ('free', 'starter', 'professional', 'business')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.business_task_statuses (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 40),
  position smallint not null check (position between 0 and 11),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, name),
  unique (workspace_id, position)
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 160),
  detail text not null default '' check (length(detail) <= 2000),
  email text not null default '' check (length(email) <= 254),
  phone text not null default '' check (length(phone) <= 60),
  notes text not null default '' check (length(notes) <= 2000),
  status text not null default 'Active' check (length(status) between 1 and 40),
  legacy_data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 160),
  detail text not null default '' check (length(detail) <= 2000),
  amount_minor bigint not null default 0 check (amount_minor >= 0),
  status text not null default 'Active' check (length(status) between 1 and 40),
  progress smallint not null default 0 check (progress between 0 and 100),
  record_date date,
  legacy_data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  unique (workspace_id, id, client_id),
  foreign key (workspace_id, client_id)
    references public.clients(workspace_id, id) on delete restrict
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid,
  parent_task_id uuid,
  name text not null check (length(btrim(name)) between 1 and 160),
  detail text not null default '' check (length(detail) <= 2000),
  status text not null default 'To do',
  priority text not null default 'Medium' check (priority in ('Low', 'Medium', 'High', 'Urgent')),
  assignee text not null default '' check (length(assignee) <= 160),
  start_date date,
  due_date date,
  estimated_minutes integer not null default 0 check (estimated_minutes between 0 and 1000000),
  actual_minutes integer not null default 0 check (actual_minutes between 0 and 1000000),
  archived boolean not null default false,
  checklist jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist) = 'array'),
  comments jsonb not null default '[]'::jsonb check (jsonb_typeof(comments) = 'array'),
  legacy_data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, project_id)
    references public.projects(workspace_id, id) on delete restrict,
  foreign key (workspace_id, parent_task_id)
    references public.tasks(workspace_id, id) on delete restrict
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid not null,
  project_id uuid,
  reference text not null check (length(btrim(reference)) between 1 and 160),
  detail text not null default '' check (length(detail) <= 2000),
  status text not null default 'Draft' check (length(status) between 1 and 40),
  due_date date,
  subtotal_minor bigint not null check (subtotal_minor >= 0),
  tax_rate_bps integer not null default 0 check (tax_rate_bps between 0 and 10000),
  tax_minor bigint not null default 0 check (tax_minor >= 0),
  total_minor bigint not null check (total_minor > 0),
  legacy_data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  unique (workspace_id, reference),
  foreign key (workspace_id, client_id)
    references public.clients(workspace_id, id) on delete restrict,
  foreign key (workspace_id, project_id, client_id)
    references public.projects(workspace_id, id, client_id) on delete restrict,
  check (subtotal_minor + tax_minor = total_minor)
);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  invoice_id uuid not null,
  position integer not null check (position >= 0),
  description text not null check (length(btrim(description)) between 1 and 200),
  amount_minor bigint not null check (amount_minor > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  unique (workspace_id, invoice_id, position),
  foreign key (workspace_id, invoice_id)
    references public.invoices(workspace_id, id) on delete cascade
);

create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid not null,
  project_id uuid,
  reference text not null check (length(btrim(reference)) between 1 and 160),
  detail text not null default '' check (length(detail) <= 2000),
  status text not null default 'Draft' check (length(status) between 1 and 40),
  record_date date,
  subtotal_minor bigint not null check (subtotal_minor >= 0),
  tax_rate_bps integer not null default 0 check (tax_rate_bps between 0 and 10000),
  tax_minor bigint not null default 0 check (tax_minor >= 0),
  total_minor bigint not null check (total_minor >= 0),
  legacy_data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  unique (workspace_id, reference),
  foreign key (workspace_id, client_id)
    references public.clients(workspace_id, id) on delete restrict,
  foreign key (workspace_id, project_id, client_id)
    references public.projects(workspace_id, id, client_id) on delete restrict,
  check (subtotal_minor + tax_minor = total_minor)
);

create table public.quotation_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  quotation_id uuid not null,
  position integer not null check (position >= 0),
  description text not null check (length(btrim(description)) between 1 and 200),
  amount_minor bigint not null check (amount_minor > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  unique (workspace_id, quotation_id, position),
  foreign key (workspace_id, quotation_id)
    references public.quotations(workspace_id, id) on delete cascade
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  invoice_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 160),
  detail text not null default '' check (length(detail) <= 2000),
  status text not null default 'Paid' check (length(status) between 1 and 40),
  payment_reference text not null check (length(btrim(payment_reference)) between 1 and 160),
  amount_minor bigint not null check (amount_minor > 0),
  paid_date date,
  legacy_data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, invoice_id)
    references public.invoices(workspace_id, id) on delete restrict
);

create unique index payments_reference_per_invoice
  on public.payments (workspace_id, invoice_id, lower(payment_reference));

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 160),
  detail text not null default '' check (length(detail) <= 2000),
  status text not null default 'Active' check (length(status) between 1 and 40),
  amount_minor bigint not null check (amount_minor >= 0),
  record_date date,
  legacy_data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (length(btrim(action)) between 1 and 80),
  record_type text not null check (
    record_type in ('clients', 'projects', 'tasks', 'invoices', 'quotations', 'payments', 'expenses')
  ),
  record_id uuid,
  name text not null check (length(btrim(name)) between 1 and 160),
  occurred_at timestamptz not null default now(),
  legacy_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index clients_by_workspace_created on public.clients (workspace_id, created_at desc);
create index projects_by_workspace_client on public.projects (workspace_id, client_id);
create index tasks_by_workspace_due on public.tasks (workspace_id, due_date);
create index tasks_by_workspace_project on public.tasks (workspace_id, project_id);
create index invoices_by_workspace_due on public.invoices (workspace_id, due_date);
create index invoices_by_workspace_client on public.invoices (workspace_id, client_id);
create index quotations_by_workspace_date on public.quotations (workspace_id, record_date);
create index quotations_by_workspace_client on public.quotations (workspace_id, client_id);
create index payments_by_workspace_date on public.payments (workspace_id, paid_date);
create index payments_by_workspace_invoice on public.payments (workspace_id, invoice_id);
create index expenses_by_workspace_date on public.expenses (workspace_id, record_date);
create index activities_by_workspace_time on public.activities (workspace_id, occurred_at desc);

create function public.initialize_workspace_business_data()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.business_settings (workspace_id, business_name) values (new.id, new.name);
  insert into public.business_task_statuses (workspace_id, name, position)
  values
    (new.id, 'To do', 0),
    (new.id, 'In progress', 1),
    (new.id, 'Blocked', 2),
    (new.id, 'Completed', 3);
  return new;
end;
$$;

revoke all on function public.initialize_workspace_business_data() from public, anon, authenticated;
create trigger workspaces_initialize_business_data
after insert on public.workspaces
for each row execute function public.initialize_workspace_business_data();

insert into public.business_settings (workspace_id, business_name)
select id, name from public.workspaces;

insert into public.business_task_statuses (workspace_id, name, position)
select workspace.id, status.name, status.position
from public.workspaces as workspace
cross join (values
  ('To do'::text, 0::smallint),
  ('In progress'::text, 1::smallint),
  ('Blocked'::text, 2::smallint),
  ('Completed'::text, 3::smallint)
) as status(name, position);

create function public.prevent_workspace_transfer()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'Records cannot be moved between workspaces'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create function public.enforce_record_creator()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select auth.uid()) is not null then
      new.created_by := (select auth.uid());
    end if;
  elsif new.created_by is distinct from old.created_by then
    raise exception 'Record creator cannot be changed'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_workspace_transfer() from public, anon, authenticated;
revoke all on function public.enforce_record_creator() from public, anon, authenticated;

create trigger settings_prevent_workspace_transfer before update of workspace_id on public.business_settings
for each row execute function public.prevent_workspace_transfer();
create trigger task_statuses_prevent_workspace_transfer before update of workspace_id on public.business_task_statuses
for each row execute function public.prevent_workspace_transfer();
create trigger clients_prevent_workspace_transfer before update of workspace_id on public.clients
for each row execute function public.prevent_workspace_transfer();
create trigger projects_prevent_workspace_transfer before update of workspace_id on public.projects
for each row execute function public.prevent_workspace_transfer();
create trigger tasks_prevent_workspace_transfer before update of workspace_id on public.tasks
for each row execute function public.prevent_workspace_transfer();
create trigger invoices_prevent_workspace_transfer before update of workspace_id on public.invoices
for each row execute function public.prevent_workspace_transfer();
create trigger invoice_items_prevent_workspace_transfer before update of workspace_id on public.invoice_items
for each row execute function public.prevent_workspace_transfer();
create trigger quotations_prevent_workspace_transfer before update of workspace_id on public.quotations
for each row execute function public.prevent_workspace_transfer();
create trigger quotation_items_prevent_workspace_transfer before update of workspace_id on public.quotation_items
for each row execute function public.prevent_workspace_transfer();
create trigger payments_prevent_workspace_transfer before update of workspace_id on public.payments
for each row execute function public.prevent_workspace_transfer();
create trigger expenses_prevent_workspace_transfer before update of workspace_id on public.expenses
for each row execute function public.prevent_workspace_transfer();

create trigger clients_enforce_record_creator before insert or update of created_by on public.clients
for each row execute function public.enforce_record_creator();
create trigger projects_enforce_record_creator before insert or update of created_by on public.projects
for each row execute function public.enforce_record_creator();
create trigger tasks_enforce_record_creator before insert or update of created_by on public.tasks
for each row execute function public.enforce_record_creator();
create trigger invoices_enforce_record_creator before insert or update of created_by on public.invoices
for each row execute function public.enforce_record_creator();
create trigger quotations_enforce_record_creator before insert or update of created_by on public.quotations
for each row execute function public.enforce_record_creator();
create trigger payments_enforce_record_creator before insert or update of created_by on public.payments
for each row execute function public.enforce_record_creator();
create trigger expenses_enforce_record_creator before insert or update of created_by on public.expenses
for each row execute function public.enforce_record_creator();

create trigger settings_updated_at before update on public.business_settings
for each row execute function public.set_updated_at();
create trigger task_statuses_updated_at before update on public.business_task_statuses
for each row execute function public.set_updated_at();
create trigger clients_updated_at before update on public.clients
for each row execute function public.set_updated_at();
create trigger projects_updated_at before update on public.projects
for each row execute function public.set_updated_at();
create trigger tasks_updated_at before update on public.tasks
for each row execute function public.set_updated_at();
create trigger invoices_updated_at before update on public.invoices
for each row execute function public.set_updated_at();
create trigger invoice_items_updated_at before update on public.invoice_items
for each row execute function public.set_updated_at();
create trigger quotations_updated_at before update on public.quotations
for each row execute function public.set_updated_at();
create trigger quotation_items_updated_at before update on public.quotation_items
for each row execute function public.set_updated_at();
create trigger payments_updated_at before update on public.payments
for each row execute function public.set_updated_at();
create trigger expenses_updated_at before update on public.expenses
for each row execute function public.set_updated_at();

alter table public.business_settings enable row level security;
alter table public.business_task_statuses enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.quotations enable row level security;
alter table public.quotation_items enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.activities enable row level security;

alter table public.business_settings force row level security;
alter table public.business_task_statuses force row level security;
alter table public.clients force row level security;
alter table public.projects force row level security;
alter table public.tasks force row level security;
alter table public.invoices force row level security;
alter table public.invoice_items force row level security;
alter table public.quotations force row level security;
alter table public.quotation_items force row level security;
alter table public.payments force row level security;
alter table public.expenses force row level security;
alter table public.activities force row level security;

revoke all on public.business_settings, public.business_task_statuses, public.clients,
  public.projects, public.tasks, public.invoices, public.invoice_items, public.quotations,
  public.quotation_items, public.payments, public.expenses, public.activities
from anon, authenticated;

grant select on public.business_settings to authenticated;
grant update (business_name, email, phone, address, logo_data_url, currency,
  default_tax_rate_bps, preferred_plan) on public.business_settings to authenticated;

grant select, delete on public.business_task_statuses to authenticated;
grant insert (workspace_id, name, position) on public.business_task_statuses to authenticated;
grant update (name, position) on public.business_task_statuses to authenticated;

grant select, delete on public.clients, public.projects, public.tasks, public.invoices,
  public.invoice_items, public.quotations, public.quotation_items, public.payments, public.expenses
to authenticated;
grant insert (workspace_id, name, detail, email, phone, notes, status, legacy_data)
  on public.clients to authenticated;
grant update (name, detail, email, phone, notes, status, legacy_data)
  on public.clients to authenticated;
grant insert (workspace_id, client_id, name, detail, amount_minor, status, progress, record_date, legacy_data)
  on public.projects to authenticated;
grant update (client_id, name, detail, amount_minor, status, progress, record_date, legacy_data)
  on public.projects to authenticated;
grant insert (workspace_id, project_id, parent_task_id, name, detail, status, priority, assignee,
  start_date, due_date, estimated_minutes, actual_minutes, archived, checklist, comments, legacy_data)
  on public.tasks to authenticated;
grant update (project_id, parent_task_id, name, detail, status, priority, assignee, start_date,
  due_date, estimated_minutes, actual_minutes, archived, checklist, comments, legacy_data)
  on public.tasks to authenticated;
grant insert (workspace_id, client_id, project_id, reference, detail, status, due_date,
  subtotal_minor, tax_rate_bps, tax_minor, total_minor, legacy_data)
  on public.invoices to authenticated;
grant update (client_id, project_id, reference, detail, status, due_date, subtotal_minor,
  tax_rate_bps, tax_minor, total_minor, legacy_data) on public.invoices to authenticated;
grant insert (workspace_id, invoice_id, position, description, amount_minor)
  on public.invoice_items to authenticated;
grant update (invoice_id, position, description, amount_minor)
  on public.invoice_items to authenticated;
grant insert (workspace_id, client_id, project_id, reference, detail, status, record_date,
  subtotal_minor, tax_rate_bps, tax_minor, total_minor, legacy_data)
  on public.quotations to authenticated;
grant update (client_id, project_id, reference, detail, status, record_date, subtotal_minor,
  tax_rate_bps, tax_minor, total_minor, legacy_data) on public.quotations to authenticated;
grant insert (workspace_id, quotation_id, position, description, amount_minor)
  on public.quotation_items to authenticated;
grant update (quotation_id, position, description, amount_minor)
  on public.quotation_items to authenticated;
grant insert (workspace_id, invoice_id, name, detail, status, payment_reference, amount_minor, paid_date, legacy_data)
  on public.payments to authenticated;
grant update (invoice_id, name, detail, status, payment_reference, amount_minor, paid_date, legacy_data)
  on public.payments to authenticated;
grant insert (workspace_id, name, detail, status, amount_minor, record_date, legacy_data)
  on public.expenses to authenticated;
grant update (name, detail, status, amount_minor, record_date, legacy_data)
  on public.expenses to authenticated;
grant select, insert (workspace_id, actor_id, action, record_type, record_id, name, occurred_at, legacy_data)
  on public.activities to authenticated;

create policy business_settings_select_member on public.business_settings
for select to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager', 'member']));
create policy business_settings_update_admin on public.business_settings
for update to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin']));

create policy business_task_statuses_select_member on public.business_task_statuses
for select to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager', 'member']));
create policy business_task_statuses_manage_admin on public.business_task_statuses
for all to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin']));

create policy clients_select_member on public.clients
for select to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager', 'member']));
create policy clients_manage_staff on public.clients
for all to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']));

create policy projects_select_member on public.projects
for select to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager', 'member']));
create policy projects_manage_staff on public.projects
for all to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']));

create policy tasks_select_member on public.tasks
for select to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager', 'member']));
create policy tasks_manage_staff on public.tasks
for all to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']));

create policy invoices_select_member on public.invoices
for select to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager', 'member']));
create policy invoices_manage_staff on public.invoices
for all to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']));

create policy invoice_items_select_member on public.invoice_items
for select to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager', 'member']));
create policy invoice_items_manage_staff on public.invoice_items
for all to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']));

create policy quotations_select_member on public.quotations
for select to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager', 'member']));
create policy quotations_manage_staff on public.quotations
for all to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']));

create policy quotation_items_select_member on public.quotation_items
for select to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager', 'member']));
create policy quotation_items_manage_staff on public.quotation_items
for all to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']));

create policy payments_select_member on public.payments
for select to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager', 'member']));
create policy payments_manage_staff on public.payments
for all to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']));

create policy expenses_select_member on public.expenses
for select to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager', 'member']));
create policy expenses_manage_staff on public.expenses
for all to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager']));

create policy activities_select_member on public.activities
for select to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager', 'member']));
create policy activities_insert_staff on public.activities
for insert to authenticated
with check (
  actor_id = (select auth.uid())
  and public.has_workspace_role(workspace_id, array['owner', 'admin', 'manager'])
  and (
    record_id is null
    or (record_type = 'clients' and exists (
      select 1 from public.clients as related
      where related.workspace_id = activities.workspace_id and related.id = activities.record_id
    ))
    or (record_type = 'projects' and exists (
      select 1 from public.projects as related
      where related.workspace_id = activities.workspace_id and related.id = activities.record_id
    ))
    or (record_type = 'tasks' and exists (
      select 1 from public.tasks as related
      where related.workspace_id = activities.workspace_id and related.id = activities.record_id
    ))
    or (record_type = 'invoices' and exists (
      select 1 from public.invoices as related
      where related.workspace_id = activities.workspace_id and related.id = activities.record_id
    ))
    or (record_type = 'quotations' and exists (
      select 1 from public.quotations as related
      where related.workspace_id = activities.workspace_id and related.id = activities.record_id
    ))
    or (record_type = 'payments' and exists (
      select 1 from public.payments as related
      where related.workspace_id = activities.workspace_id and related.id = activities.record_id
    ))
    or (record_type = 'expenses' and exists (
      select 1 from public.expenses as related
      where related.workspace_id = activities.workspace_id and related.id = activities.record_id
    ))
  )
);

commit;
