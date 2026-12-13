-- CamTech V8 / Phase 6: Supabase multi-tenant foundation
-- Apply only after reviewing the deployment guide. No service-role key belongs in the client.
begin;

create extension if not exists pgcrypto;

create table if not exists public.camtech_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 160),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.camtech_company_members (
  company_id uuid not null references public.camtech_companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','cashier','tech')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

-- The application currently syncs one encrypted database envelope. The server can
-- isolate tenants and authenticate members, but cannot enforce record-level roles
-- inside AES-GCM ciphertext. Fine-grained CRUD authorization needs a normalized API.
create table if not exists public.camtech_encrypted_sync_state (
  company_id uuid primary key references public.camtech_companies(id) on delete cascade,
  envelope jsonb not null,
  revision bigint not null default 0 check (revision >= 0),
  updated_by uuid not null references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now(),
  constraint camtech_sync_envelope_shape check (
    jsonb_typeof(envelope) = 'object'
    and envelope ->> '__camtechEncrypted' = 'true'
    and envelope ->> 'purpose' = 'camtech-cloud-sync'
    and envelope ->> 'algorithm' = 'AES-256-GCM'
    and envelope ->> 'kdf' = 'PBKDF2-SHA-256'
    and coalesce(envelope ->> 'salt','') <> ''
    and coalesce(envelope ->> 'iv','') <> ''
    and coalesce(envelope ->> 'data','') <> ''
  )
);

create table if not exists public.camtech_security_audit (
  id bigint generated always as identity primary key,
  company_id uuid not null references public.camtech_companies(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (length(trim(event_type)) between 1 and 80),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists camtech_members_user_idx on public.camtech_company_members(user_id, is_active);
create index if not exists camtech_audit_company_time_idx on public.camtech_security_audit(company_id, created_at desc);

create or replace function public.camtech_is_member(p_company_id uuid)
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.camtech_company_members m
    where m.company_id = p_company_id
      and m.user_id = (select auth.uid())
      and m.is_active = true
  );
$$;

create or replace function public.camtech_has_role(p_company_id uuid, p_roles text[])
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.camtech_company_members m
    where m.company_id = p_company_id
      and m.user_id = (select auth.uid())
      and m.is_active = true
      and m.role = any(p_roles)
  );
$$;

-- First authenticated user creates a company and becomes its admin atomically.
create or replace function public.camtech_create_company(p_name text)
returns uuid language plpgsql security definer
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_name is null or length(trim(p_name)) not between 2 and 160 then
    raise exception 'Invalid company name';
  end if;
  insert into public.camtech_companies(name, created_by)
    values (trim(p_name), v_user_id) returning id into v_company_id;
  insert into public.camtech_company_members(company_id, user_id, role)
    values (v_company_id, v_user_id, 'admin');
  return v_company_id;
end;
$$;

alter table public.camtech_companies enable row level security;
alter table public.camtech_company_members enable row level security;
alter table public.camtech_encrypted_sync_state enable row level security;
alter table public.camtech_security_audit enable row level security;

-- Companies: members can see their tenant; only admins can edit its name.
drop policy if exists camtech_company_select on public.camtech_companies;
create policy camtech_company_select on public.camtech_companies
for select to authenticated using (public.camtech_is_member(id));
drop policy if exists camtech_company_update on public.camtech_companies;
create policy camtech_company_update on public.camtech_companies
for update to authenticated using (public.camtech_has_role(id, array['admin']))
with check (public.camtech_has_role(id, array['admin']));

-- Membership: all active members can view directory; only admins manage roles.
drop policy if exists camtech_members_select on public.camtech_company_members;
create policy camtech_members_select on public.camtech_company_members
for select to authenticated using (public.camtech_is_member(company_id));
drop policy if exists camtech_members_insert on public.camtech_company_members;
create policy camtech_members_insert on public.camtech_company_members
for insert to authenticated with check (public.camtech_has_role(company_id, array['admin']));
drop policy if exists camtech_members_update on public.camtech_company_members;
create policy camtech_members_update on public.camtech_company_members
for update to authenticated using (public.camtech_has_role(company_id, array['admin']))
with check (public.camtech_has_role(company_id, array['admin']));
drop policy if exists camtech_members_delete on public.camtech_company_members;
create policy camtech_members_delete on public.camtech_company_members
for delete to authenticated using (public.camtech_has_role(company_id, array['admin']) and user_id <> (select auth.uid()));

-- Encrypted snapshot: all authenticated company members may sync the envelope.
-- This is tenant isolation, not per-record cashier/technician authorization.
drop policy if exists camtech_sync_select on public.camtech_encrypted_sync_state;
create policy camtech_sync_select on public.camtech_encrypted_sync_state
for select to authenticated using (public.camtech_is_member(company_id));
drop policy if exists camtech_sync_insert on public.camtech_encrypted_sync_state;
create policy camtech_sync_insert on public.camtech_encrypted_sync_state
for insert to authenticated with check (
  public.camtech_is_member(company_id) and updated_by = (select auth.uid())
);
drop policy if exists camtech_sync_update on public.camtech_encrypted_sync_state;
create policy camtech_sync_update on public.camtech_encrypted_sync_state
for update to authenticated using (public.camtech_is_member(company_id))
with check (public.camtech_is_member(company_id) and updated_by = (select auth.uid()));
drop policy if exists camtech_sync_delete on public.camtech_encrypted_sync_state;
create policy camtech_sync_delete on public.camtech_encrypted_sync_state
for delete to authenticated using (public.camtech_has_role(company_id, array['admin']));

-- Audit rows are intentionally read-only to clients in this foundation migration.
drop policy if exists camtech_audit_select on public.camtech_security_audit;
create policy camtech_audit_select on public.camtech_security_audit
for select to authenticated using (public.camtech_has_role(company_id, array['admin']));

revoke all on public.camtech_companies, public.camtech_company_members,
  public.camtech_encrypted_sync_state, public.camtech_security_audit from anon;
grant select, update on public.camtech_companies to authenticated;
grant select, insert, update, delete on public.camtech_company_members to authenticated;
grant select, insert, update, delete on public.camtech_encrypted_sync_state to authenticated;
grant select on public.camtech_security_audit to authenticated;
grant execute on function public.camtech_is_member(uuid) to authenticated;
grant execute on function public.camtech_has_role(uuid, text[]) to authenticated;
grant execute on function public.camtech_create_company(text) to authenticated;

commit;
