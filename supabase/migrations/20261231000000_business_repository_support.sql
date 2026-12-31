-- Atomic invoice-reference allocation for the authenticated business repository.
-- Requires 20261230 business database foundation.
begin;

create function public.next_business_invoice_sequence(target_workspace_id uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  allocated_sequence bigint;
  highest_reference bigint;
begin
  if not public.has_workspace_role(
    target_workspace_id,
    array['owner', 'admin', 'manager']
  ) then
    raise exception 'Workspace role cannot create invoices'
      using errcode = '42501';
  end if;

  select coalesce(max(substring(reference from 4)::bigint), 0)
  into highest_reference
  from public.invoices
  where workspace_id = target_workspace_id
    and reference ~ '^CF-[0-9]{1,18}$';

  update public.workspaces
  set invoice_sequence = greatest(invoice_sequence, highest_reference) + 1
  where id = target_workspace_id
  returning invoice_sequence into allocated_sequence;

  if allocated_sequence is null then
    raise exception 'Workspace does not exist'
      using errcode = 'P0002';
  end if;
  return allocated_sequence;
end;
$$;

revoke all on function public.next_business_invoice_sequence(uuid) from public, anon;
grant execute on function public.next_business_invoice_sequence(uuid) to authenticated;

create function public.record_business_activity()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  record_data jsonb;
  record_workspace_id uuid;
  record_uuid uuid;
  record_label text;
  related_client_id uuid;
  related_project_id uuid;
  activity_action text;
begin
  if tg_op = 'DELETE' then
    record_data := to_jsonb(old);
    activity_action := 'Deleted';
  else
    record_data := to_jsonb(new);
    activity_action := case when tg_op = 'INSERT' then 'Created' else 'Updated' end;
  end if;

  record_workspace_id := (record_data ->> 'workspace_id')::uuid;
  record_uuid := (record_data ->> 'id')::uuid;
  record_label := coalesce(record_data ->> 'name', record_data ->> 'reference', '');

  if tg_table_name = 'clients' then
    related_client_id := record_uuid;
  elsif tg_table_name = 'projects' then
    related_client_id := nullif(record_data ->> 'client_id', '')::uuid;
    related_project_id := record_uuid;
  elsif tg_table_name in ('invoices', 'quotations') then
    related_client_id := nullif(record_data ->> 'client_id', '')::uuid;
    related_project_id := nullif(record_data ->> 'project_id', '')::uuid;
  elsif tg_table_name = 'tasks' then
    related_project_id := nullif(record_data ->> 'project_id', '')::uuid;
    select project.client_id into related_client_id
    from public.projects as project
    where project.workspace_id = record_workspace_id
      and project.id = related_project_id;
  elsif tg_table_name = 'payments' then
    select invoice.client_id, invoice.project_id
    into related_client_id, related_project_id
    from public.invoices as invoice
    where invoice.workspace_id = record_workspace_id
      and invoice.id = (record_data ->> 'invoice_id')::uuid;
  end if;

  insert into public.activities (
    workspace_id, actor_id, action, record_type, record_id, name, legacy_data
  ) values (
    record_workspace_id,
    (select auth.uid()),
    activity_action,
    tg_table_name,
    case when tg_op = 'DELETE' then null else record_uuid end,
    record_label,
    jsonb_build_object(
      'recordId', record_uuid,
      'clientId', coalesce(related_client_id::text, ''),
      'projectId', coalesce(related_project_id::text, '')
    )
  );
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.record_business_activity() from public, anon, authenticated;

create trigger clients_record_activity after insert or update or delete on public.clients
for each row execute function public.record_business_activity();
create trigger projects_record_activity after insert or update or delete on public.projects
for each row execute function public.record_business_activity();
create trigger tasks_record_activity after insert or update or delete on public.tasks
for each row execute function public.record_business_activity();
create trigger invoices_record_activity after insert or update or delete on public.invoices
for each row execute function public.record_business_activity();
create trigger quotations_record_activity after insert or update or delete on public.quotations
for each row execute function public.record_business_activity();
create trigger payments_record_activity after insert or update or delete on public.payments
for each row execute function public.record_business_activity();
create trigger expenses_record_activity after insert or update or delete on public.expenses
for each row execute function public.record_business_activity();

create function public.save_business_document(
  target_workspace_id uuid,
  document_type text,
  target_document_id uuid,
  document jsonb,
  line_items jsonb
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  saved_id uuid;
begin
  if document_type is null or document_type not in ('invoices', 'quotations') then
    raise exception 'Unsupported business document type' using errcode = '22023';
  end if;
  if jsonb_typeof(document) is distinct from 'object'
    or jsonb_typeof(line_items) is distinct from 'array'
    or jsonb_array_length(line_items) < 1 then
    raise exception 'A document and line-item array are required' using errcode = '22023';
  end if;
  if not public.has_workspace_role(
    target_workspace_id,
    array['owner', 'admin', 'manager']
  ) then
    raise exception 'Workspace role cannot manage business documents'
      using errcode = '42501';
  end if;

  if document_type = 'invoices' then
    if target_document_id is null then
      insert into public.invoices (
        workspace_id, client_id, project_id, reference, detail, status, due_date,
        subtotal_minor, tax_rate_bps, tax_minor, total_minor, legacy_data
      ) values (
        target_workspace_id,
        (document ->> 'client_id')::uuid,
        nullif(document ->> 'project_id', '')::uuid,
        document ->> 'reference',
        coalesce(document ->> 'detail', ''),
        coalesce(document ->> 'status', 'Active'),
        nullif(document ->> 'due_date', '')::date,
        (document ->> 'subtotal_minor')::bigint,
        (document ->> 'tax_rate_bps')::integer,
        (document ->> 'tax_minor')::bigint,
        (document ->> 'total_minor')::bigint,
        coalesce(document -> 'legacy_data', '{}'::jsonb)
      ) returning id into saved_id;
    else
      update public.invoices set
        client_id = (document ->> 'client_id')::uuid,
        project_id = nullif(document ->> 'project_id', '')::uuid,
        reference = document ->> 'reference',
        detail = coalesce(document ->> 'detail', ''),
        status = coalesce(document ->> 'status', 'Active'),
        due_date = nullif(document ->> 'due_date', '')::date,
        subtotal_minor = (document ->> 'subtotal_minor')::bigint,
        tax_rate_bps = (document ->> 'tax_rate_bps')::integer,
        tax_minor = (document ->> 'tax_minor')::bigint,
        total_minor = (document ->> 'total_minor')::bigint,
        legacy_data = coalesce(document -> 'legacy_data', '{}'::jsonb)
      where workspace_id = target_workspace_id and id = target_document_id
      returning id into saved_id;
      if saved_id is null then
        raise exception 'Invoice not found' using errcode = 'P0002';
      end if;
    end if;

    delete from public.invoice_items
    where workspace_id = target_workspace_id and invoice_id = saved_id;
    insert into public.invoice_items (workspace_id, invoice_id, position, description, amount_minor)
    select target_workspace_id, saved_id, (item.ordinality - 1)::integer,
      item.value ->> 'description', (item.value ->> 'amount_minor')::bigint
    from jsonb_array_elements(line_items) with ordinality as item(value, ordinality);
  else
    if target_document_id is null then
      insert into public.quotations (
        workspace_id, client_id, project_id, reference, detail, status, record_date,
        subtotal_minor, tax_rate_bps, tax_minor, total_minor, legacy_data
      ) values (
        target_workspace_id,
        (document ->> 'client_id')::uuid,
        nullif(document ->> 'project_id', '')::uuid,
        document ->> 'reference',
        coalesce(document ->> 'detail', ''),
        coalesce(document ->> 'status', 'Active'),
        nullif(document ->> 'record_date', '')::date,
        (document ->> 'subtotal_minor')::bigint,
        (document ->> 'tax_rate_bps')::integer,
        (document ->> 'tax_minor')::bigint,
        (document ->> 'total_minor')::bigint,
        coalesce(document -> 'legacy_data', '{}'::jsonb)
      ) returning id into saved_id;
    else
      update public.quotations set
        client_id = (document ->> 'client_id')::uuid,
        project_id = nullif(document ->> 'project_id', '')::uuid,
        reference = document ->> 'reference',
        detail = coalesce(document ->> 'detail', ''),
        status = coalesce(document ->> 'status', 'Active'),
        record_date = nullif(document ->> 'record_date', '')::date,
        subtotal_minor = (document ->> 'subtotal_minor')::bigint,
        tax_rate_bps = (document ->> 'tax_rate_bps')::integer,
        tax_minor = (document ->> 'tax_minor')::bigint,
        total_minor = (document ->> 'total_minor')::bigint,
        legacy_data = coalesce(document -> 'legacy_data', '{}'::jsonb)
      where workspace_id = target_workspace_id and id = target_document_id
      returning id into saved_id;
      if saved_id is null then
        raise exception 'Quotation not found' using errcode = 'P0002';
      end if;
    end if;

    delete from public.quotation_items
    where workspace_id = target_workspace_id and quotation_id = saved_id;
    insert into public.quotation_items (workspace_id, quotation_id, position, description, amount_minor)
    select target_workspace_id, saved_id, (item.ordinality - 1)::integer,
      item.value ->> 'description', (item.value ->> 'amount_minor')::bigint
    from jsonb_array_elements(line_items) with ordinality as item(value, ordinality);
  end if;
  return saved_id;
end;
$$;

revoke all on function public.save_business_document(uuid, text, uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_business_document(uuid, text, uuid, jsonb, jsonb) to authenticated;

create function public.save_business_task_statuses(
  target_workspace_id uuid,
  status_names text[]
)
returns text[]
language plpgsql
set search_path = ''
as $$
begin
  if not public.has_workspace_role(
    target_workspace_id,
    array['owner', 'admin']
  ) then
    raise exception 'Workspace role cannot manage task statuses'
      using errcode = '42501';
  end if;
  if status_names is null
    or cardinality(status_names) < 2
    or cardinality(status_names) > 12
    or exists (
      select 1 from unnest(status_names) as status(name)
      where length(btrim(status.name)) < 1 or length(status.name) > 40
    )
    or cardinality(status_names) <> (
      select count(distinct status.name) from unnest(status_names) as status(name)
    ) then
    raise exception 'Use 2 to 12 unique task statuses, each up to 40 characters'
      using errcode = '22023';
  end if;
  if exists (
    select 1 from public.tasks as task
    where task.workspace_id = target_workspace_id
      and not (task.status = any(status_names))
  ) then
    raise exception 'Every status currently used by a task must be retained'
      using errcode = '23514';
  end if;

  delete from public.business_task_statuses
  where workspace_id = target_workspace_id;
  insert into public.business_task_statuses (workspace_id, name, position)
  select target_workspace_id, requested.name, (requested.ordinality - 1)::smallint
  from unnest(status_names) with ordinality as requested(name, ordinality);
  return status_names;
end;
$$;

revoke all on function public.save_business_task_statuses(uuid, text[]) from public, anon;
grant execute on function public.save_business_task_statuses(uuid, text[]) to authenticated;

create function public.enforce_invoice_payment_balance()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  invoice_total bigint;
  previously_paid bigint;
begin
  select invoice.total_minor into invoice_total
  from public.invoices as invoice
  where invoice.workspace_id = new.workspace_id
    and invoice.id = new.invoice_id
  for update;
  if invoice_total is null then
    raise exception 'Payment invoice does not exist'
      using errcode = '23503';
  end if;

  if tg_op = 'UPDATE' then
    select coalesce(sum(payment.amount_minor), 0) into previously_paid
    from public.payments as payment
    where payment.workspace_id = new.workspace_id
      and payment.invoice_id = new.invoice_id
      and payment.id <> new.id;
  else
    select coalesce(sum(payment.amount_minor), 0) into previously_paid
    from public.payments as payment
    where payment.workspace_id = new.workspace_id
      and payment.invoice_id = new.invoice_id;
  end if;

  if previously_paid + new.amount_minor > invoice_total then
    raise exception 'Payment exceeds the invoice outstanding balance'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create function public.enforce_invoice_total_not_below_payments()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  previously_paid bigint;
begin
  if new.total_minor < old.total_minor then
    select coalesce(sum(payment.amount_minor), 0) into previously_paid
    from public.payments as payment
    where payment.workspace_id = new.workspace_id
      and payment.invoice_id = new.id;
    if new.total_minor < previously_paid then
      raise exception 'Invoice total cannot be below recorded payments'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_invoice_payment_balance() from public, anon, authenticated;
revoke all on function public.enforce_invoice_total_not_below_payments() from public, anon, authenticated;

create trigger payments_enforce_invoice_balance
before insert or update on public.payments
for each row execute function public.enforce_invoice_payment_balance();
create trigger invoices_enforce_paid_total
before update of total_minor on public.invoices
for each row execute function public.enforce_invoice_total_not_below_payments();

commit;
