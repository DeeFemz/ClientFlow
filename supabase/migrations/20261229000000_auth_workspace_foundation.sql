-- REVIEW BEFORE APPLYING:
-- This migration creates account and workspace foundation tables only.
-- Inspect the hosted project's schema first. Existing relations with these names
-- must be reviewed manually; this script intentionally does not use IF NOT EXISTS.
-- Business records remain in local JSON and are not migrated by this file.

begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  avatar_url text,
  phone_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  owner_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_memberships (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'manager', 'member')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  check (role <> 'owner' or status = 'active'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create unique index workspace_memberships_one_owner
  on public.workspace_memberships (workspace_id)
  where role = 'owner';

create index workspace_memberships_user_status
  on public.workspace_memberships (user_id, status, workspace_id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger workspaces_set_updated_at
before update on public.workspaces
for each row execute function public.set_updated_at();

create trigger workspace_memberships_set_updated_at
before update on public.workspace_memberships
for each row execute function public.set_updated_at();

create function public.sync_auth_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  initial_workspace_name text;
  initial_workspace_id uuid;
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do update
  set email = excluded.email,
      updated_at = now();

  if tg_op = 'INSERT' then
    initial_workspace_name := btrim(new.raw_user_meta_data ->> 'workspace_name');
    if length(initial_workspace_name) between 1 and 120 then
      insert into public.workspaces (name, owner_id)
      values (initial_workspace_name, new.id)
      returning id into initial_workspace_id;

      insert into public.workspace_memberships (workspace_id, user_id, role)
      values (initial_workspace_id, new.id, 'owner');
    end if;
  end if;

  return new;
end;
$$;

create trigger auth_user_profile_sync
after insert or update of email on auth.users
for each row execute function public.sync_auth_user_profile();

insert into public.profiles (id, email, full_name)
select
  id,
  coalesce(email, ''),
  coalesce(raw_user_meta_data ->> 'full_name', '')
from auth.users
on conflict (id) do update
set email = excluded.email,
    updated_at = now();

with initial_workspaces as (
  insert into public.workspaces (name, owner_id)
  select
    btrim(user_row.raw_user_meta_data ->> 'workspace_name'),
    user_row.id
  from auth.users as user_row
  where length(btrim(user_row.raw_user_meta_data ->> 'workspace_name')) between 1 and 120
  returning id, owner_id
)
insert into public.workspace_memberships (workspace_id, user_id, role)
select id, owner_id, 'owner'
from initial_workspaces;

create function public.has_workspace_role(target_workspace_id uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_memberships as membership
    where membership.workspace_id = target_workspace_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
      and membership.role = any (allowed_roles)
  );
$$;

create function public.create_workspace(workspace_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  new_workspace_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required';
  end if;

  if workspace_name is null or length(btrim(workspace_name)) not between 1 and 120 then
    raise exception 'Workspace name must be between 1 and 120 characters';
  end if;

  insert into public.workspaces (name, owner_id)
  values (btrim(workspace_name), current_user_id)
  returning id into new_workspace_id;

  insert into public.workspace_memberships (workspace_id, user_id, role)
  values (new_workspace_id, current_user_id, 'owner');

  return new_workspace_id;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.sync_auth_user_profile() from public, anon, authenticated;
revoke all on function public.has_workspace_role(uuid, text[]) from public, anon;
revoke all on function public.create_workspace(text) from public, anon;
grant execute on function public.has_workspace_role(uuid, text[]) to authenticated;
grant execute on function public.create_workspace(text) to authenticated;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_memberships enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, avatar_url, phone_number) on public.profiles to authenticated;

create policy profiles_select_self
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy profiles_update_self
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

revoke all on public.workspaces from anon, authenticated;
grant select on public.workspaces to authenticated;
grant update (name), delete on public.workspaces to authenticated;

create policy workspaces_select_members
on public.workspaces for select to authenticated
using (public.has_workspace_role(id, array['owner', 'admin', 'manager', 'member']));

create policy workspaces_update_admins
on public.workspaces for update to authenticated
using (public.has_workspace_role(id, array['owner', 'admin']))
with check (public.has_workspace_role(id, array['owner', 'admin']));

create policy workspaces_delete_owner
on public.workspaces for delete to authenticated
using (public.has_workspace_role(id, array['owner']));

revoke all on public.workspace_memberships from anon, authenticated;
grant select, insert, delete on public.workspace_memberships to authenticated;
grant update (role, status) on public.workspace_memberships to authenticated;

create policy memberships_select_self_or_admin
on public.workspace_memberships for select to authenticated
using (
  user_id = (select auth.uid())
  or public.has_workspace_role(workspace_id, array['owner', 'admin'])
);

create policy memberships_insert_by_admin
on public.workspace_memberships for insert to authenticated
with check (
  user_id <> (select auth.uid())
  and status = 'active'
  and (
    (
      role in ('member', 'manager')
      and public.has_workspace_role(workspace_id, array['owner', 'admin'])
    )
    or (
      role = 'admin'
      and public.has_workspace_role(workspace_id, array['owner'])
    )
  )
);

create policy memberships_update_by_admin
on public.workspace_memberships for update to authenticated
using (
  user_id <> (select auth.uid())
  and role <> 'owner'
  and public.has_workspace_role(workspace_id, array['owner', 'admin'])
  and (
    role <> 'admin'
    or public.has_workspace_role(workspace_id, array['owner'])
  )
)
with check (
  user_id <> (select auth.uid())
  and role in ('admin', 'manager', 'member')
  and public.has_workspace_role(workspace_id, array['owner', 'admin'])
  and (
    role <> 'admin'
    or public.has_workspace_role(workspace_id, array['owner'])
  )
);

create policy memberships_delete_by_admin
on public.workspace_memberships for delete to authenticated
using (
  user_id <> (select auth.uid())
  and role <> 'owner'
  and public.has_workspace_role(workspace_id, array['owner', 'admin'])
  and (
    role <> 'admin'
    or public.has_workspace_role(workspace_id, array['owner'])
  )
);

commit;
