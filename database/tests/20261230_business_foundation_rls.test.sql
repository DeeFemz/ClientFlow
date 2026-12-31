-- Run only against a disposable Supabase/PostgreSQL test database after applying
-- both prerequisite migrations. Uses pgTAP and rolls all fixture data back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(25);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'authenticated', 'authenticated',
   'rls-a@example.test', '', now(), '{"provider":"email"}', '{}', now(), now()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'authenticated', 'authenticated',
   'rls-b@example.test', '', now(), '{"provider":"email"}', '{}', now(), now()),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'authenticated', 'authenticated',
   'rls-c@example.test', '', now(), '{"provider":"email"}', '{}', now(), now()),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'authenticated', 'authenticated',
   'rls-d@example.test', '', now(), '{"provider":"email"}', '{}', now(), now());

insert into public.workspaces (id, name, owner_id)
values
  ('11111111-1111-4111-8111-111111111111', 'RLS test A', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('22222222-2222-4222-8222-222222222222', 'RLS test B', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

insert into public.workspace_memberships (workspace_id, user_id, role)
values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'owner'),
  ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'owner'),
  ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'member');

insert into public.clients (id, workspace_id, name)
values
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'Client A'),
  ('44444444-4444-4444-8444-444444444444', '22222222-2222-4222-8222-222222222222', 'Client B');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
select is((select count(*) from public.clients), 1::bigint, 'owner sees only own workspace clients');
select is((select count(*) from public.clients where workspace_id = '22222222-2222-4222-8222-222222222222'), 0::bigint,
  'another workspace client is hidden');
select lives_ok($$select public.create_workspace('Created through RPC')$$, 'authenticated user can create a workspace');
select is((select count(*) from public.workspace_memberships where user_id = auth.uid()), 2::bigint,
  'workspace creation creates owner membership');
select is((select count(*) from public.business_settings), 2::bigint, 'created workspace receives settings');
select is((select count(*) from public.business_task_statuses), 8::bigint, 'created workspace receives default statuses');
insert into public.clients (workspace_id, name)
values (
  '11111111-1111-4111-8111-111111111111',
  'Created by current user'
);
select is(
  (select created_by from public.clients where name = 'Created by current user'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  'record creator is derived from the verified auth identity'
);
select throws_ok(
  $$update public.clients set created_by = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    where name = 'Created by current user'$$,
  '42501', null, 'authenticated cannot update the created_by column'
);
select throws_ok(
  $$insert into public.clients (workspace_id, name)
    values ('22222222-2222-4222-8222-222222222222', 'forbidden')$$,
  '42501', null, 'cannot insert into another workspace'
);
select throws_ok(
  $$update public.clients set workspace_id = '22222222-2222-4222-8222-222222222222'
    where id = '33333333-3333-4333-8333-333333333333'$$,
  '42501', null, 'authenticated cannot update workspace_id to move a record'
);
select is(
  (with deleted as (
    delete from public.clients where id = '44444444-4444-4444-8444-444444444444'
    returning id
  ) select count(*) from deleted),
  0::bigint,
  'cannot delete a record belonging to another workspace'
);
select throws_ok(
  $$insert into public.projects (workspace_id, client_id, name)
    values ('22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333', 'cross-tenant relation')$$,
  '42501', null, 'cannot use another workspace when creating a linked record'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true);
select throws_ok(
  $$insert into public.projects (workspace_id, client_id, name)
    values ('22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333', 'cross-tenant relation')$$,
  '23503', null, 'composite foreign key rejects cross-workspace relationship'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', true);
select is((select count(*) from public.workspace_memberships), 1::bigint, 'member sees only their own membership row');
select is((select count(*) from public.clients), 1::bigint, 'member can read workspace business data');
select throws_ok(
  $$insert into public.clients (workspace_id, name)
    values ('11111111-1111-4111-8111-111111111111', 'member write')$$,
  '42501', null, 'member cannot insert business records'
);
select is(
  (with changed as (
    update public.business_settings set business_name = 'member edit'
    where workspace_id = '11111111-1111-4111-8111-111111111111'
    returning workspace_id
  ) select count(*) from changed),
  0::bigint,
  'member cannot update business settings'
);
select is(
  (with changed as (
    update public.business_task_statuses set name = 'member edit'
    where workspace_id = '11111111-1111-4111-8111-111111111111' and name = 'To do'
    returning workspace_id
  ) select count(*) from changed),
  0::bigint,
  'member cannot update task status configuration'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', true);
select is((select count(*) from public.clients), 0::bigint, 'authenticated non-member sees no business records');
select ok(
  not public.has_workspace_role('11111111-1111-4111-8111-111111111111', array['member']),
  'workspace without membership fails role verification'
);
select throws_ok(
  $$insert into public.clients (workspace_id, name)
    values ('11111111-1111-4111-8111-111111111111', 'non-member write')$$,
  '42501', null, 'authenticated non-member cannot insert business records'
);
reset role;

set local role anon;
select throws_ok(
  $$select count(*) from public.clients$$,
  '42501', null, 'unauthenticated role cannot query business records'
);
reset role;

select is((select count(*) from public.business_settings), 3::bigint, 'all workspaces have initialized settings');
select is((select count(*) from public.business_task_statuses), 12::bigint, 'all workspaces have initialized task statuses');
select ok(
  (select prosecdef and proconfig @> array['search_path=""']
   from pg_proc
   where oid = 'public.has_workspace_role(uuid,text[])'::regprocedure),
  'workspace role helper remains a fixed-search-path security definer'
);
select * from finish();
rollback;
