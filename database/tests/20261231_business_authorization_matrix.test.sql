-- Run only against a disposable Supabase/PostgreSQL test database after applying
-- both prerequisite migrations. Uses synthetic fixtures and rolls them back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(50);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'authenticated', 'authenticated',
   'matrix-a@example.test', '', now(), '{"provider":"email"}', '{}', now(), now()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'authenticated', 'authenticated',
   'matrix-b@example.test', '', now(), '{"provider":"email"}', '{}', now(), now()),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'authenticated', 'authenticated',
   'matrix-member@example.test', '', now(), '{"provider":"email"}', '{}', now(), now()),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'authenticated', 'authenticated',
   'matrix-outsider@example.test', '', now(), '{"provider":"email"}', '{}', now(), now()),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'authenticated', 'authenticated',
   'matrix-admin@example.test', '', now(), '{"provider":"email"}', '{}', now(), now()),
  ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'authenticated', 'authenticated',
   'matrix-manager@example.test', '', now(), '{"provider":"email"}', '{}', now(), now()),
  ('abababab-abab-4bab-8bab-abababababab', 'authenticated', 'authenticated',
   'matrix-suspended@example.test', '', now(), '{"provider":"email"}', '{}', now(), now());

insert into public.workspaces (id, name, owner_id)
values
  ('11111111-1111-4111-8111-111111111111', 'Matrix workspace A', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('22222222-2222-4222-8222-222222222222', 'Matrix workspace B', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

insert into public.workspace_memberships (workspace_id, user_id, role, status)
values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'owner', 'active'),
  ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'owner', 'active'),
  ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'member', 'active'),
  ('11111111-1111-4111-8111-111111111111', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'admin', 'active'),
  ('11111111-1111-4111-8111-111111111111', 'ffffffff-ffff-4fff-8fff-ffffffffffff', 'manager', 'active'),
  ('11111111-1111-4111-8111-111111111111', 'abababab-abab-4bab-8bab-abababababab', 'manager', 'suspended');

insert into public.clients (id, workspace_id, name, created_by)
values
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'Matrix client A', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('44444444-4444-4444-8444-444444444444', '22222222-2222-4222-8222-222222222222', 'Matrix client B', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

insert into public.projects (id, workspace_id, client_id, name)
values
  ('55555555-5555-4555-8555-555555555555', '11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333', 'Matrix project A'),
  ('66666666-6666-4666-8666-666666666666', '22222222-2222-4222-8222-222222222222', '44444444-4444-4444-8444-444444444444', 'Matrix project B');

insert into public.tasks (id, workspace_id, name)
values
  ('77777777-7777-4777-8777-777777777777', '11111111-1111-4111-8111-111111111111', 'Matrix task A'),
  ('88888888-8888-4888-8888-888888888888', '22222222-2222-4222-8222-222222222222', 'Matrix task B');

insert into public.invoices (id, workspace_id, client_id, reference, subtotal_minor, total_minor)
values
  ('99999999-9999-4999-8999-999999999999', '11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333', 'MATRIX-INVOICE-A', 100, 100),
  ('10101010-1010-4010-8010-101010101010', '22222222-2222-4222-8222-222222222222', '44444444-4444-4444-8444-444444444444', 'MATRIX-INVOICE-B', 100, 100);

insert into public.invoice_items (workspace_id, invoice_id, position, description, amount_minor)
values
  ('11111111-1111-4111-8111-111111111111', '99999999-9999-4999-8999-999999999999', 0, 'Matrix invoice item A', 100),
  ('22222222-2222-4222-8222-222222222222', '10101010-1010-4010-8010-101010101010', 0, 'Matrix invoice item B', 100);

insert into public.quotations (id, workspace_id, client_id, reference, subtotal_minor, total_minor)
values
  ('12121212-1212-4212-8212-121212121212', '11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333', 'MATRIX-QUOTE-A', 0, 0),
  ('13131313-1313-4313-8313-131313131313', '22222222-2222-4222-8222-222222222222', '44444444-4444-4444-8444-444444444444', 'MATRIX-QUOTE-B', 0, 0);

insert into public.quotation_items (workspace_id, quotation_id, position, description, amount_minor)
values
  ('11111111-1111-4111-8111-111111111111', '12121212-1212-4212-8212-121212121212', 0, 'Matrix quotation item A', 1),
  ('22222222-2222-4222-8222-222222222222', '13131313-1313-4313-8313-131313131313', 0, 'Matrix quotation item B', 1);

insert into public.payments (workspace_id, invoice_id, name, payment_reference, amount_minor)
values
  ('11111111-1111-4111-8111-111111111111', '99999999-9999-4999-8999-999999999999', 'Matrix payment A', 'MATRIX-PAYMENT-A', 1),
  ('22222222-2222-4222-8222-222222222222', '10101010-1010-4010-8010-101010101010', 'Matrix payment B', 'MATRIX-PAYMENT-B', 1);

insert into public.expenses (workspace_id, name, amount_minor)
values
  ('11111111-1111-4111-8111-111111111111', 'Matrix expense A', 1),
  ('22222222-2222-4222-8222-222222222222', 'Matrix expense B', 1);

insert into public.activities (workspace_id, actor_id, action, record_type, record_id, name)
values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'created', 'clients', '33333333-3333-4333-8333-333333333333', 'Matrix activity A'),
  ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'created', 'clients', '44444444-4444-4444-8444-444444444444', 'Matrix activity B');

select is(
  array[
    has_table_privilege('authenticated', 'public.business_settings', 'select'),
    has_table_privilege('authenticated', 'public.business_task_statuses', 'select'),
    has_table_privilege('authenticated', 'public.clients', 'select'),
    has_table_privilege('authenticated', 'public.projects', 'select'),
    has_table_privilege('authenticated', 'public.tasks', 'select'),
    has_table_privilege('authenticated', 'public.invoices', 'select'),
    has_table_privilege('authenticated', 'public.invoice_items', 'select'),
    has_table_privilege('authenticated', 'public.quotations', 'select'),
    has_table_privilege('authenticated', 'public.quotation_items', 'select'),
    has_table_privilege('authenticated', 'public.payments', 'select'),
    has_table_privilege('authenticated', 'public.expenses', 'select'),
    has_table_privilege('authenticated', 'public.activities', 'select')
  ],
  array[true, true, true, true, true, true, true, true, true, true, true, true],
  'authenticated has direct SELECT grants on every business table'
);
select is(
  array[
    has_any_column_privilege('authenticated', 'public.business_settings', 'insert'),
    has_any_column_privilege('authenticated', 'public.business_task_statuses', 'insert'),
    has_any_column_privilege('authenticated', 'public.clients', 'insert'),
    has_any_column_privilege('authenticated', 'public.projects', 'insert'),
    has_any_column_privilege('authenticated', 'public.tasks', 'insert'),
    has_any_column_privilege('authenticated', 'public.invoices', 'insert'),
    has_any_column_privilege('authenticated', 'public.invoice_items', 'insert'),
    has_any_column_privilege('authenticated', 'public.quotations', 'insert'),
    has_any_column_privilege('authenticated', 'public.quotation_items', 'insert'),
    has_any_column_privilege('authenticated', 'public.payments', 'insert'),
    has_any_column_privilege('authenticated', 'public.expenses', 'insert'),
    has_any_column_privilege('authenticated', 'public.activities', 'insert')
  ],
  array[false, true, true, true, true, true, true, true, true, true, true, true],
  'authenticated INSERT grants match the current business-table matrix'
);
select is(
  array[
    has_any_column_privilege('authenticated', 'public.business_settings', 'update'),
    has_any_column_privilege('authenticated', 'public.business_task_statuses', 'update'),
    has_any_column_privilege('authenticated', 'public.clients', 'update'),
    has_any_column_privilege('authenticated', 'public.projects', 'update'),
    has_any_column_privilege('authenticated', 'public.tasks', 'update'),
    has_any_column_privilege('authenticated', 'public.invoices', 'update'),
    has_any_column_privilege('authenticated', 'public.invoice_items', 'update'),
    has_any_column_privilege('authenticated', 'public.quotations', 'update'),
    has_any_column_privilege('authenticated', 'public.quotation_items', 'update'),
    has_any_column_privilege('authenticated', 'public.payments', 'update'),
    has_any_column_privilege('authenticated', 'public.expenses', 'update'),
    has_any_column_privilege('authenticated', 'public.activities', 'update')
  ],
  array[true, true, true, true, true, true, true, true, true, true, true, false],
  'authenticated UPDATE grants match the current business-table matrix'
);
select is(
  array[
    has_table_privilege('authenticated', 'public.business_settings', 'delete'),
    has_table_privilege('authenticated', 'public.business_task_statuses', 'delete'),
    has_table_privilege('authenticated', 'public.clients', 'delete'),
    has_table_privilege('authenticated', 'public.projects', 'delete'),
    has_table_privilege('authenticated', 'public.tasks', 'delete'),
    has_table_privilege('authenticated', 'public.invoices', 'delete'),
    has_table_privilege('authenticated', 'public.invoice_items', 'delete'),
    has_table_privilege('authenticated', 'public.quotations', 'delete'),
    has_table_privilege('authenticated', 'public.quotation_items', 'delete'),
    has_table_privilege('authenticated', 'public.payments', 'delete'),
    has_table_privilege('authenticated', 'public.expenses', 'delete'),
    has_table_privilege('authenticated', 'public.activities', 'delete')
  ],
  array[false, true, true, true, true, true, true, true, true, true, true, false],
  'authenticated DELETE grants match the current business-table matrix'
);
select is(
  array[
    has_table_privilege('anon', 'public.business_settings', 'select'),
    has_table_privilege('anon', 'public.business_task_statuses', 'select'),
    has_table_privilege('anon', 'public.clients', 'select'),
    has_table_privilege('anon', 'public.projects', 'select'),
    has_table_privilege('anon', 'public.tasks', 'select'),
    has_table_privilege('anon', 'public.invoices', 'select'),
    has_table_privilege('anon', 'public.invoice_items', 'select'),
    has_table_privilege('anon', 'public.quotations', 'select'),
    has_table_privilege('anon', 'public.quotation_items', 'select'),
    has_table_privilege('anon', 'public.payments', 'select'),
    has_table_privilege('anon', 'public.expenses', 'select'),
    has_table_privilege('anon', 'public.activities', 'select')
  ],
  array[false, false, false, false, false, false, false, false, false, false, false, false],
  'anon has no SELECT grants on business tables'
);
select is(
  array[
    has_any_column_privilege('anon', 'public.business_settings', 'insert'),
    has_any_column_privilege('anon', 'public.business_task_statuses', 'insert'),
    has_any_column_privilege('anon', 'public.clients', 'insert'),
    has_any_column_privilege('anon', 'public.projects', 'insert'),
    has_any_column_privilege('anon', 'public.tasks', 'insert'),
    has_any_column_privilege('anon', 'public.invoices', 'insert'),
    has_any_column_privilege('anon', 'public.invoice_items', 'insert'),
    has_any_column_privilege('anon', 'public.quotations', 'insert'),
    has_any_column_privilege('anon', 'public.quotation_items', 'insert'),
    has_any_column_privilege('anon', 'public.payments', 'insert'),
    has_any_column_privilege('anon', 'public.expenses', 'insert'),
    has_any_column_privilege('anon', 'public.activities', 'insert')
  ],
  array[false, false, false, false, false, false, false, false, false, false, false, false],
  'anon has no INSERT grants on business tables'
);
select is(
  array[
    has_any_column_privilege('anon', 'public.business_settings', 'update'),
    has_any_column_privilege('anon', 'public.business_task_statuses', 'update'),
    has_any_column_privilege('anon', 'public.clients', 'update'),
    has_any_column_privilege('anon', 'public.projects', 'update'),
    has_any_column_privilege('anon', 'public.tasks', 'update'),
    has_any_column_privilege('anon', 'public.invoices', 'update'),
    has_any_column_privilege('anon', 'public.invoice_items', 'update'),
    has_any_column_privilege('anon', 'public.quotations', 'update'),
    has_any_column_privilege('anon', 'public.quotation_items', 'update'),
    has_any_column_privilege('anon', 'public.payments', 'update'),
    has_any_column_privilege('anon', 'public.expenses', 'update'),
    has_any_column_privilege('anon', 'public.activities', 'update')
  ],
  array[false, false, false, false, false, false, false, false, false, false, false, false],
  'anon has no UPDATE grants on business tables'
);
select is(
  array[
    has_table_privilege('anon', 'public.business_settings', 'delete'),
    has_table_privilege('anon', 'public.business_task_statuses', 'delete'),
    has_table_privilege('anon', 'public.clients', 'delete'),
    has_table_privilege('anon', 'public.projects', 'delete'),
    has_table_privilege('anon', 'public.tasks', 'delete'),
    has_table_privilege('anon', 'public.invoices', 'delete'),
    has_table_privilege('anon', 'public.invoice_items', 'delete'),
    has_table_privilege('anon', 'public.quotations', 'delete'),
    has_table_privilege('anon', 'public.quotation_items', 'delete'),
    has_table_privilege('anon', 'public.payments', 'delete'),
    has_table_privilege('anon', 'public.expenses', 'delete'),
    has_table_privilege('anon', 'public.activities', 'delete')
  ],
  array[false, false, false, false, false, false, false, false, false, false, false, false],
  'anon has no DELETE grants on business tables'
);
select is(
  array[
    has_column_privilege('authenticated', 'public.business_settings', 'workspace_id', 'update'),
    has_column_privilege('authenticated', 'public.business_task_statuses', 'workspace_id', 'update'),
    has_column_privilege('authenticated', 'public.clients', 'workspace_id', 'update'),
    has_column_privilege('authenticated', 'public.projects', 'workspace_id', 'update'),
    has_column_privilege('authenticated', 'public.tasks', 'workspace_id', 'update'),
    has_column_privilege('authenticated', 'public.invoices', 'workspace_id', 'update'),
    has_column_privilege('authenticated', 'public.invoice_items', 'workspace_id', 'update'),
    has_column_privilege('authenticated', 'public.quotations', 'workspace_id', 'update'),
    has_column_privilege('authenticated', 'public.quotation_items', 'workspace_id', 'update'),
    has_column_privilege('authenticated', 'public.payments', 'workspace_id', 'update'),
    has_column_privilege('authenticated', 'public.expenses', 'workspace_id', 'update'),
    has_column_privilege('authenticated', 'public.activities', 'workspace_id', 'update')
  ],
  array[false, false, false, false, false, false, false, false, false, false, false, false],
  'authenticated cannot update workspace_id on any business table'
);
select ok(
  not has_column_privilege('authenticated', 'public.clients', 'created_by', 'update'),
  'authenticated cannot update the clients.created_by column directly'
);

create function public.test_staff_business_dml()
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.clients (workspace_id, name) values ('11111111-1111-4111-8111-111111111111', 'Matrix write client');
  update public.clients set name = 'Matrix write client updated' where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'Matrix write client';
  if not found then raise exception 'client update was not authorized'; end if;
  delete from public.clients where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'Matrix write client updated';
  if not found then raise exception 'client delete was not authorized'; end if;

  insert into public.projects (workspace_id, client_id, name) values ('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333', 'Matrix write project');
  update public.projects set name = 'Matrix write project updated' where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'Matrix write project';
  if not found then raise exception 'project update was not authorized'; end if;
  delete from public.projects where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'Matrix write project updated';
  if not found then raise exception 'project delete was not authorized'; end if;

  insert into public.tasks (workspace_id, name) values ('11111111-1111-4111-8111-111111111111', 'Matrix write task');
  update public.tasks set name = 'Matrix write task updated' where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'Matrix write task';
  if not found then raise exception 'task update was not authorized'; end if;
  delete from public.tasks where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'Matrix write task updated';
  if not found then raise exception 'task delete was not authorized'; end if;

  insert into public.invoices (workspace_id, client_id, reference, subtotal_minor, total_minor)
  values ('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333', 'MATRIX-WRITE-INVOICE', 1, 1);
  update public.invoices set detail = 'Matrix write invoice updated' where workspace_id = '11111111-1111-4111-8111-111111111111' and reference = 'MATRIX-WRITE-INVOICE';
  if not found then raise exception 'invoice update was not authorized'; end if;
  delete from public.invoices where workspace_id = '11111111-1111-4111-8111-111111111111' and reference = 'MATRIX-WRITE-INVOICE';
  if not found then raise exception 'invoice delete was not authorized'; end if;

  insert into public.invoice_items (workspace_id, invoice_id, position, description, amount_minor)
  values ('11111111-1111-4111-8111-111111111111', '99999999-9999-4999-8999-999999999999', 99, 'Matrix write invoice item', 1);
  update public.invoice_items set description = 'Matrix write invoice item updated' where workspace_id = '11111111-1111-4111-8111-111111111111' and invoice_id = '99999999-9999-4999-8999-999999999999' and position = 99;
  if not found then raise exception 'invoice item update was not authorized'; end if;
  delete from public.invoice_items where workspace_id = '11111111-1111-4111-8111-111111111111' and invoice_id = '99999999-9999-4999-8999-999999999999' and position = 99;
  if not found then raise exception 'invoice item delete was not authorized'; end if;

  insert into public.quotations (workspace_id, client_id, reference, subtotal_minor, total_minor)
  values ('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333', 'MATRIX-WRITE-QUOTE', 0, 0);
  update public.quotations set reference = 'MATRIX-WRITE-QUOTE-UPDATED' where workspace_id = '11111111-1111-4111-8111-111111111111' and reference = 'MATRIX-WRITE-QUOTE';
  if not found then raise exception 'quotation update was not authorized'; end if;
  delete from public.quotations where workspace_id = '11111111-1111-4111-8111-111111111111' and reference = 'MATRIX-WRITE-QUOTE-UPDATED';
  if not found then raise exception 'quotation delete was not authorized'; end if;

  insert into public.quotation_items (workspace_id, quotation_id, position, description, amount_minor)
  values ('11111111-1111-4111-8111-111111111111', '12121212-1212-4212-8212-121212121212', 99, 'Matrix write quotation item', 1);
  update public.quotation_items set description = 'Matrix write quotation item updated' where workspace_id = '11111111-1111-4111-8111-111111111111' and quotation_id = '12121212-1212-4212-8212-121212121212' and position = 99;
  if not found then raise exception 'quotation item update was not authorized'; end if;
  delete from public.quotation_items where workspace_id = '11111111-1111-4111-8111-111111111111' and quotation_id = '12121212-1212-4212-8212-121212121212' and position = 99;
  if not found then raise exception 'quotation item delete was not authorized'; end if;

  insert into public.payments (workspace_id, invoice_id, name, payment_reference, amount_minor)
  values ('11111111-1111-4111-8111-111111111111', '99999999-9999-4999-8999-999999999999', 'Matrix write payment', 'MATRIX-WRITE-PAYMENT', 1);
  update public.payments set name = 'Matrix write payment updated' where workspace_id = '11111111-1111-4111-8111-111111111111' and payment_reference = 'MATRIX-WRITE-PAYMENT';
  if not found then raise exception 'payment update was not authorized'; end if;
  delete from public.payments where workspace_id = '11111111-1111-4111-8111-111111111111' and payment_reference = 'MATRIX-WRITE-PAYMENT';
  if not found then raise exception 'payment delete was not authorized'; end if;

  insert into public.expenses (workspace_id, name, amount_minor) values ('11111111-1111-4111-8111-111111111111', 'Matrix write expense', 1);
  update public.expenses set name = 'Matrix write expense updated' where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'Matrix write expense';
  if not found then raise exception 'expense update was not authorized'; end if;
  delete from public.expenses where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'Matrix write expense updated';
  if not found then raise exception 'expense delete was not authorized'; end if;

  insert into public.activities (workspace_id, actor_id, action, record_type, record_id, name)
  values ('11111111-1111-4111-8111-111111111111', auth.uid(), 'matrix write', 'clients', '33333333-3333-4333-8333-333333333333', 'Matrix write activity');
end;
$$;

create function public.test_admin_business_dml()
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.business_settings set business_name = 'Matrix admin settings'
  where workspace_id = '11111111-1111-4111-8111-111111111111';
  if not found then raise exception 'business settings update was not authorized'; end if;

  insert into public.business_task_statuses (workspace_id, name, position)
  values ('11111111-1111-4111-8111-111111111111', 'Matrix write status', 11);
  update public.business_task_statuses set name = 'Matrix write status updated'
  where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'Matrix write status';
  if not found then raise exception 'task status update was not authorized'; end if;
  delete from public.business_task_statuses
  where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'Matrix write status updated';
  if not found then raise exception 'task status delete was not authorized'; end if;
end;
$$;

create function public.test_business_inserts_denied()
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  command_text text;
begin
  foreach command_text in array array[
    'insert into public.business_settings (workspace_id, business_name) values (''11111111-1111-4111-8111-111111111111'', ''Denied settings'')',
    'insert into public.business_task_statuses (workspace_id, name, position) values (''11111111-1111-4111-8111-111111111111'', ''Denied status'', 11)',
    'insert into public.clients (workspace_id, name) values (''11111111-1111-4111-8111-111111111111'', ''Denied client'')',
    'insert into public.projects (workspace_id, client_id, name) values (''11111111-1111-4111-8111-111111111111'', ''33333333-3333-4333-8333-333333333333'', ''Denied project'')',
    'insert into public.tasks (workspace_id, name) values (''11111111-1111-4111-8111-111111111111'', ''Denied task'')',
    'insert into public.invoices (workspace_id, client_id, reference, subtotal_minor, total_minor) values (''11111111-1111-4111-8111-111111111111'', ''33333333-3333-4333-8333-333333333333'', ''DENIED-INVOICE'', 1, 1)',
    'insert into public.invoice_items (workspace_id, invoice_id, position, description, amount_minor) values (''11111111-1111-4111-8111-111111111111'', ''99999999-9999-4999-8999-999999999999'', 99, ''Denied invoice item'', 1)',
    'insert into public.quotations (workspace_id, client_id, reference, subtotal_minor, total_minor) values (''11111111-1111-4111-8111-111111111111'', ''33333333-3333-4333-8333-333333333333'', ''DENIED-QUOTE'', 0, 0)',
    'insert into public.quotation_items (workspace_id, quotation_id, position, description, amount_minor) values (''11111111-1111-4111-8111-111111111111'', ''12121212-1212-4212-8212-121212121212'', 99, ''Denied quote item'', 1)',
    'insert into public.payments (workspace_id, invoice_id, name, payment_reference, amount_minor) values (''11111111-1111-4111-8111-111111111111'', ''99999999-9999-4999-8999-999999999999'', ''Denied payment'', ''DENIED-PAYMENT'', 1)',
    'insert into public.expenses (workspace_id, name, amount_minor) values (''11111111-1111-4111-8111-111111111111'', ''Denied expense'', 1)',
    'insert into public.activities (workspace_id, actor_id, action, record_type, record_id, name) values (''11111111-1111-4111-8111-111111111111'', auth.uid(), ''denied'', ''clients'', ''33333333-3333-4333-8333-333333333333'', ''Denied activity'')'
  ] loop
    begin
      execute command_text;
      raise exception using errcode = 'P0001', message = 'Business INSERT unexpectedly succeeded';
    exception when insufficient_privilege then
      null;
    end;
  end loop;
end;
$$;

create function public.test_business_updates_deletes_denied()
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.business_settings set business_name = 'Denied update' where workspace_id = '11111111-1111-4111-8111-111111111111';
  if found then raise exception 'business_settings UPDATE unexpectedly succeeded'; end if;
  begin
    delete from public.business_settings where workspace_id = '11111111-1111-4111-8111-111111111111';
    if found then raise exception 'business_settings DELETE unexpectedly succeeded'; end if;
  exception when insufficient_privilege then null;
  end;

  update public.business_task_statuses set name = 'Denied status update' where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'To do';
  if found then raise exception 'business_task_statuses UPDATE unexpectedly succeeded'; end if;
  delete from public.business_task_statuses where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'To do';
  if found then raise exception 'business_task_statuses DELETE unexpectedly succeeded'; end if;

  update public.clients set name = 'Denied client update' where id = '33333333-3333-4333-8333-333333333333';
  if found then raise exception 'clients UPDATE unexpectedly succeeded'; end if;
  delete from public.clients where id = '33333333-3333-4333-8333-333333333333';
  if found then raise exception 'clients DELETE unexpectedly succeeded'; end if;

  update public.projects set name = 'Denied project update' where id = '55555555-5555-4555-8555-555555555555';
  if found then raise exception 'projects UPDATE unexpectedly succeeded'; end if;
  delete from public.projects where id = '55555555-5555-4555-8555-555555555555';
  if found then raise exception 'projects DELETE unexpectedly succeeded'; end if;

  update public.tasks set name = 'Denied task update' where id = '77777777-7777-4777-8777-777777777777';
  if found then raise exception 'tasks UPDATE unexpectedly succeeded'; end if;
  delete from public.tasks where id = '77777777-7777-4777-8777-777777777777';
  if found then raise exception 'tasks DELETE unexpectedly succeeded'; end if;

  update public.invoices set detail = 'Denied invoice update' where id = '99999999-9999-4999-8999-999999999999';
  if found then raise exception 'invoices UPDATE unexpectedly succeeded'; end if;
  delete from public.invoices where id = '99999999-9999-4999-8999-999999999999';
  if found then raise exception 'invoices DELETE unexpectedly succeeded'; end if;

  update public.invoice_items set description = 'Denied item update'
  where workspace_id = '11111111-1111-4111-8111-111111111111' and invoice_id = '99999999-9999-4999-8999-999999999999' and position = 0;
  if found then raise exception 'invoice_items UPDATE unexpectedly succeeded'; end if;
  delete from public.invoice_items
  where workspace_id = '11111111-1111-4111-8111-111111111111' and invoice_id = '99999999-9999-4999-8999-999999999999' and position = 0;
  if found then raise exception 'invoice_items DELETE unexpectedly succeeded'; end if;

  update public.quotations set reference = 'DENIED-QUOTE-UPDATE' where id = '12121212-1212-4212-8212-121212121212';
  if found then raise exception 'quotations UPDATE unexpectedly succeeded'; end if;
  delete from public.quotations where id = '12121212-1212-4212-8212-121212121212';
  if found then raise exception 'quotations DELETE unexpectedly succeeded'; end if;

  update public.quotation_items set description = 'Denied quote item update'
  where workspace_id = '11111111-1111-4111-8111-111111111111' and quotation_id = '12121212-1212-4212-8212-121212121212' and position = 0;
  if found then raise exception 'quotation_items UPDATE unexpectedly succeeded'; end if;
  delete from public.quotation_items
  where workspace_id = '11111111-1111-4111-8111-111111111111' and quotation_id = '12121212-1212-4212-8212-121212121212' and position = 0;
  if found then raise exception 'quotation_items DELETE unexpectedly succeeded'; end if;

  update public.payments set name = 'Denied payment update' where invoice_id = '99999999-9999-4999-8999-999999999999' and payment_reference = 'MATRIX-PAYMENT-A';
  if found then raise exception 'payments UPDATE unexpectedly succeeded'; end if;
  delete from public.payments where invoice_id = '99999999-9999-4999-8999-999999999999' and payment_reference = 'MATRIX-PAYMENT-A';
  if found then raise exception 'payments DELETE unexpectedly succeeded'; end if;

  update public.expenses set name = 'Denied expense update' where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'Matrix expense A';
  if found then raise exception 'expenses UPDATE unexpectedly succeeded'; end if;
  delete from public.expenses where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'Matrix expense A';
  if found then raise exception 'expenses DELETE unexpectedly succeeded'; end if;

  begin
    update public.activities set name = 'Denied activity update' where workspace_id = '11111111-1111-4111-8111-111111111111';
    if found then raise exception 'activities UPDATE unexpectedly succeeded'; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.activities where workspace_id = '11111111-1111-4111-8111-111111111111';
    if found then raise exception 'activities DELETE unexpectedly succeeded'; end if;
  exception when insufficient_privilege then null;
  end;
end;
$$;

create function public.test_admin_membership_lifecycle()
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.workspace_memberships (workspace_id, user_id, role)
  values ('11111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'manager');
  if not found then raise exception 'admin could not add a manager'; end if;
  delete from public.workspace_memberships
  where workspace_id = '11111111-1111-4111-8111-111111111111'
    and user_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  if not found then raise exception 'admin could not remove a manager'; end if;
end;
$$;

create function public.test_cross_workspace_business_dml_denied()
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  target record;
  affected_rows bigint;
begin
  for target in
    select * from (values
      ('business_settings', 'business_name'),
      ('business_task_statuses', 'name'),
      ('clients', 'name'),
      ('projects', 'name'),
      ('tasks', 'name'),
      ('invoices', 'reference'),
      ('invoice_items', 'description'),
      ('quotations', 'reference'),
      ('quotation_items', 'description'),
      ('payments', 'name'),
      ('expenses', 'name'),
      ('activities', 'name')
    ) as business_table(table_name, update_column)
  loop
    begin
      execute format(
        'update public.%I set %I = %I where workspace_id = $1',
        target.table_name, target.update_column, target.update_column
      ) using '22222222-2222-4222-8222-222222222222'::uuid;
      get diagnostics affected_rows = row_count;
      if affected_rows <> 0 then
        raise exception 'cross-workspace UPDATE unexpectedly affected rows in %', target.table_name;
      end if;
    exception when insufficient_privilege then
      if target.table_name not in ('business_settings', 'activities') then
        raise;
      end if;
    end;

    begin
      execute format(
        'delete from public.%I where workspace_id = $1',
        target.table_name
      ) using '22222222-2222-4222-8222-222222222222'::uuid;
      get diagnostics affected_rows = row_count;
      if affected_rows <> 0 then
        raise exception 'cross-workspace DELETE unexpectedly affected rows in %', target.table_name;
      end if;
    exception when insufficient_privilege then
      if target.table_name not in ('business_settings', 'activities') then
        raise;
      end if;
    end;
  end loop;
end;
$$;

create function public.test_workspace_id_change_denied()
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  table_name text;
  affected_rows bigint;
begin
  foreach table_name in array array[
    'business_settings', 'business_task_statuses', 'clients', 'projects', 'tasks',
    'invoices', 'invoice_items', 'quotations', 'quotation_items', 'payments',
    'expenses', 'activities'
  ] loop
    begin
      execute format(
        'update public.%I set workspace_id = $1 where workspace_id = $2',
        table_name
      ) using
        '22222222-2222-4222-8222-222222222222'::uuid,
        '11111111-1111-4111-8111-111111111111'::uuid;
      get diagnostics affected_rows = row_count;
      if affected_rows <> 0 then
        raise exception 'workspace_id change unexpectedly affected rows in %', table_name;
      end if;
    exception when insufficient_privilege then
      null;
    end;
  end loop;
end;
$$;

grant execute on function public.test_staff_business_dml() to authenticated;
grant execute on function public.test_admin_business_dml() to authenticated;
grant execute on function public.test_business_inserts_denied() to authenticated;
grant execute on function public.test_business_updates_deletes_denied() to authenticated;
grant execute on function public.test_admin_membership_lifecycle() to authenticated;
grant execute on function public.test_cross_workspace_business_dml_denied() to authenticated;
grant execute on function public.test_workspace_id_change_denied() to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
select is(array[
  (select count(*) from public.business_settings),
  (select count(*) from public.business_task_statuses),
  (select count(*) from public.clients),
  (select count(*) from public.projects),
  (select count(*) from public.tasks),
  (select count(*) from public.invoices),
  (select count(*) from public.invoice_items),
  (select count(*) from public.quotations),
  (select count(*) from public.quotation_items),
  (select count(*) from public.payments),
  (select count(*) from public.expenses),
  (select count(*) from public.activities)
], array[1::bigint, 4::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint],
  'owner reads only workspace A across all business tables');
select lives_ok($$select public.test_staff_business_dml()$$, 'owner can write operational tables and insert activities directly');
select lives_ok($$select public.test_admin_business_dml()$$, 'owner can update settings and manage task statuses directly');
select is((with changed as (
  update public.clients set name = 'Cross-workspace update'
  where id = '44444444-4444-4444-8444-444444444444' returning id
) select count(*) from changed), 0::bigint, 'owner cannot update another workspace client');
select is((with deleted as (
  delete from public.clients where id = '44444444-4444-4444-8444-444444444444' returning id
) select count(*) from deleted), 0::bigint, 'owner cannot delete another workspace client');
select throws_ok(
  $$update public.clients set workspace_id = '22222222-2222-4222-8222-222222222222' where id = '33333333-3333-4333-8333-333333333333'$$,
  '42501', null, 'authenticated owner cannot change workspace_id'
);
select throws_ok(
  $$update public.clients set created_by = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' where id = '33333333-3333-4333-8333-333333333333'$$,
  '42501', null, 'authenticated owner cannot change created_by'
);
select lives_ok($$select public.test_cross_workspace_business_dml_denied()$$, 'owner cannot update or delete records in another workspace across business tables');
select lives_ok($$select public.test_workspace_id_change_denied()$$, 'owner cannot change workspace_id across business tables');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true);
select is(array[
  (select count(*) from public.business_settings),
  (select count(*) from public.business_task_statuses),
  (select count(*) from public.clients),
  (select count(*) from public.projects),
  (select count(*) from public.tasks),
  (select count(*) from public.invoices),
  (select count(*) from public.invoice_items),
  (select count(*) from public.quotations),
  (select count(*) from public.quotation_items),
  (select count(*) from public.payments),
  (select count(*) from public.expenses),
  (select count(*) from public.activities)
], array[1::bigint, 4::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint],
  'owner of workspace B reads only workspace B across all business tables');
select throws_ok(
  $$insert into public.projects (workspace_id, client_id, name) values ('22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333', 'Cross-workspace relation')$$,
  '23503', null, 'composite foreign key rejects a cross-workspace relationship'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', true);
select is(array[
  (select count(*) from public.business_settings),
  (select count(*) from public.business_task_statuses),
  (select count(*) from public.clients),
  (select count(*) from public.projects),
  (select count(*) from public.tasks),
  (select count(*) from public.invoices),
  (select count(*) from public.invoice_items),
  (select count(*) from public.quotations),
  (select count(*) from public.quotation_items),
  (select count(*) from public.payments),
  (select count(*) from public.expenses),
  (select count(*) from public.activities)
], array[1::bigint, 4::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint],
  'admin reads only workspace A across all business tables');
select lives_ok($$select public.test_staff_business_dml()$$, 'admin can write operational tables and insert activities directly');
select lives_ok($$select public.test_admin_business_dml()$$, 'admin can update settings and manage task statuses directly');
select lives_ok($$select public.test_admin_membership_lifecycle()$$, 'admin can add and remove a manager without changing owner membership');
select throws_ok(
  $$insert into public.workspace_memberships (workspace_id, user_id, role) values ('11111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'admin')$$,
  '42501', null, 'admin cannot grant another user the admin role'
);
select is((with changed as (
  update public.workspace_memberships set status = 'suspended'
  where workspace_id = '11111111-1111-4111-8111-111111111111'
    and user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' returning user_id
) select count(*) from changed), 0::bigint, 'admin cannot change the owner membership');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'ffffffff-ffff-4fff-8fff-ffffffffffff', true);
select is(array[
  (select count(*) from public.business_settings),
  (select count(*) from public.business_task_statuses),
  (select count(*) from public.clients),
  (select count(*) from public.projects),
  (select count(*) from public.tasks),
  (select count(*) from public.invoices),
  (select count(*) from public.invoice_items),
  (select count(*) from public.quotations),
  (select count(*) from public.quotation_items),
  (select count(*) from public.payments),
  (select count(*) from public.expenses),
  (select count(*) from public.activities)
], array[1::bigint, 4::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint],
  'manager reads only workspace A across all business tables');
select lives_ok($$select public.test_staff_business_dml()$$, 'manager can write operational tables and insert activities directly');
select is((with changed as (
  update public.business_settings set business_name = 'Manager settings attempt'
  where workspace_id = '11111111-1111-4111-8111-111111111111' returning workspace_id
) select count(*) from changed), 0::bigint, 'manager cannot update business settings');
select throws_ok(
  $$insert into public.business_task_statuses (workspace_id, name, position) values ('11111111-1111-4111-8111-111111111111', 'Manager status attempt', 11)$$,
  '42501', null, 'manager cannot insert task statuses'
);
select is((with deleted as (
  delete from public.business_task_statuses
  where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'To do' returning name
) select count(*) from deleted), 0::bigint, 'manager cannot delete task statuses');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', true);
select is(array[
  (select count(*) from public.business_settings),
  (select count(*) from public.business_task_statuses),
  (select count(*) from public.clients),
  (select count(*) from public.projects),
  (select count(*) from public.tasks),
  (select count(*) from public.invoices),
  (select count(*) from public.invoice_items),
  (select count(*) from public.quotations),
  (select count(*) from public.quotation_items),
  (select count(*) from public.payments),
  (select count(*) from public.expenses),
  (select count(*) from public.activities)
], array[1::bigint, 4::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint, 1::bigint],
  'member reads workspace A but not workspace B across all business tables');
select lives_ok($$select public.test_business_inserts_denied()$$, 'member cannot INSERT into any business table');
select lives_ok($$select public.test_business_updates_deletes_denied()$$, 'member cannot UPDATE or DELETE any business table');
select is((with changed as (
  update public.workspace_memberships set role = 'admin'
  where workspace_id = '11111111-1111-4111-8111-111111111111'
    and user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' returning user_id
) select count(*) from changed), 0::bigint, 'member cannot promote their own membership');
select is((with deleted as (
  delete from public.workspace_memberships
  where workspace_id = '11111111-1111-4111-8111-111111111111'
    and user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' returning user_id
) select count(*) from deleted), 0::bigint, 'member cannot delete their own membership');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'abababab-abab-4bab-8bab-abababababab', true);
select is(array[
  (select count(*) from public.business_settings),
  (select count(*) from public.business_task_statuses),
  (select count(*) from public.clients),
  (select count(*) from public.projects),
  (select count(*) from public.tasks),
  (select count(*) from public.invoices),
  (select count(*) from public.invoice_items),
  (select count(*) from public.quotations),
  (select count(*) from public.quotation_items),
  (select count(*) from public.payments),
  (select count(*) from public.expenses),
  (select count(*) from public.activities)
], array[0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint],
  'suspended member sees no business tables');
select lives_ok($$select public.test_business_inserts_denied()$$, 'suspended member cannot INSERT into any business table');
select lives_ok($$select public.test_business_updates_deletes_denied()$$, 'suspended member cannot UPDATE or DELETE any business table');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', true);
select is(array[
  (select count(*) from public.business_settings),
  (select count(*) from public.business_task_statuses),
  (select count(*) from public.clients),
  (select count(*) from public.projects),
  (select count(*) from public.tasks),
  (select count(*) from public.invoices),
  (select count(*) from public.invoice_items),
  (select count(*) from public.quotations),
  (select count(*) from public.quotation_items),
  (select count(*) from public.payments),
  (select count(*) from public.expenses),
  (select count(*) from public.activities)
], array[0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint],
  'non-member sees no business tables');
select lives_ok($$select public.test_business_inserts_denied()$$, 'non-member cannot INSERT into any business table');
select lives_ok($$select public.test_business_updates_deletes_denied()$$, 'non-member cannot UPDATE or DELETE any business table');
select throws_ok(
  $$insert into public.workspace_memberships (workspace_id, user_id, role) values ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'admin')$$,
  '42501', null, 'manager cannot grant workspace membership'
);
reset role;

set local role anon;
select throws_ok($$select count(*) from public.clients$$, '42501', null, 'unauthenticated user cannot SELECT business tables');
select throws_ok($$insert into public.clients (workspace_id, name) values ('11111111-1111-4111-8111-111111111111', 'Anon insert')$$, '42501', null, 'unauthenticated user cannot INSERT business rows');
select throws_ok($$update public.clients set name = 'Anon update' where id = '33333333-3333-4333-8333-333333333333'$$, '42501', null, 'unauthenticated user cannot UPDATE business rows');
select throws_ok($$delete from public.clients where id = '33333333-3333-4333-8333-333333333333'$$, '42501', null, 'unauthenticated user cannot DELETE business rows');
reset role;

set local role postgres;
select throws_ok(
  $$update public.clients set created_by = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' where id = '33333333-3333-4333-8333-333333333333'$$,
  '23514', 'Record creator cannot be changed', 'record creator trigger rejects privileged mutation'
);
select throws_ok(
  $$update public.clients set workspace_id = '22222222-2222-4222-8222-222222222222' where id = '33333333-3333-4333-8333-333333333333'$$,
  '23514', 'Records cannot be moved between workspaces', 'workspace transfer trigger rejects privileged mutation'
);
reset role;

select * from finish();
rollback;