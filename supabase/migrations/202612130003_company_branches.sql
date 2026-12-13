-- CamTech V8 / Phase 10: company branches and scoped memberships
-- Adds branch records and member-to-branch assignments.
-- IMPORTANT: encrypted whole-company snapshots remain company-wide; this migration
-- does not enforce branch-level data isolation inside the encrypted payload.
begin;

create table if not exists public.camtech_branches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.camtech_companies(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 120),
  code text not null check (length(trim(code)) between 1 and 32),
  is_main boolean not null default false,
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, id),
  unique (company_id, code)
);

create unique index if not exists camtech_one_main_branch_per_company
  on public.camtech_branches(company_id) where is_main = true;

create table if not exists public.camtech_member_branches (
  company_id uuid not null,
  branch_id uuid not null,
  user_id uuid not null,
  assigned_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (company_id, branch_id, user_id),
  foreign key (company_id, branch_id)
    references public.camtech_branches(company_id, id) on delete cascade,
  foreign key (company_id, user_id)
    references public.camtech_company_members(company_id, user_id) on delete cascade
);

create index if not exists camtech_branches_company_active_idx
  on public.camtech_branches(company_id, is_active);
create index if not exists camtech_member_branches_user_idx
  on public.camtech_member_branches(company_id, user_id);

-- Existing companies receive a default main branch. New companies get one atomically below.
insert into public.camtech_branches(company_id, name, code, is_main, created_by)
select c.id, 'الفرع الرئيسي', 'MAIN', true, c.created_by
from public.camtech_companies c
where not exists (
  select 1 from public.camtech_branches b
  where b.company_id = c.id and b.is_main = true
)
on conflict (company_id, code) do nothing;

-- Replace bootstrap function so every new company starts with a main branch.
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
  insert into public.camtech_branches(company_id, name, code, is_main, created_by)
    values (v_company_id, 'الفرع الرئيسي', 'MAIN', true, v_user_id);
  return v_company_id;
end;
$$;

create or replace function public.camtech_is_branch_member(p_company_id uuid, p_branch_id uuid)
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.camtech_company_members m
    where m.company_id = p_company_id
      and m.user_id = (select auth.uid())
      and m.is_active = true
      and (
        m.role = 'admin'
        or exists (
          select 1 from public.camtech_member_branches mb
          where mb.company_id = p_company_id
            and mb.branch_id = p_branch_id
            and mb.user_id = (select auth.uid())
        )
      )
  );
$$;

alter table public.camtech_branches enable row level security;
alter table public.camtech_member_branches enable row level security;

drop policy if exists camtech_branches_select on public.camtech_branches;
create policy camtech_branches_select on public.camtech_branches
for select to authenticated using (public.camtech_is_member(company_id));

drop policy if exists camtech_branches_insert on public.camtech_branches;
create policy camtech_branches_insert on public.camtech_branches
for insert to authenticated with check (
  public.camtech_has_role(company_id, array['admin'])
  and created_by = (select auth.uid())
);

drop policy if exists camtech_branches_update on public.camtech_branches;
create policy camtech_branches_update on public.camtech_branches
for update to authenticated using (public.camtech_has_role(company_id, array['admin']))
with check (public.camtech_has_role(company_id, array['admin']));

drop policy if exists camtech_branches_delete on public.camtech_branches;
create policy camtech_branches_delete on public.camtech_branches
for delete to authenticated using (
  public.camtech_has_role(company_id, array['admin']) and is_main = false
);

drop policy if exists camtech_member_branches_select on public.camtech_member_branches;
create policy camtech_member_branches_select on public.camtech_member_branches
for select to authenticated using (
  public.camtech_is_member(company_id)
  and (user_id = (select auth.uid()) or public.camtech_has_role(company_id, array['admin']))
);

drop policy if exists camtech_member_branches_insert on public.camtech_member_branches;
create policy camtech_member_branches_insert on public.camtech_member_branches
for insert to authenticated with check (
  public.camtech_has_role(company_id, array['admin'])
  and assigned_by = (select auth.uid())
);

drop policy if exists camtech_member_branches_delete on public.camtech_member_branches;
create policy camtech_member_branches_delete on public.camtech_member_branches
for delete to authenticated using (public.camtech_has_role(company_id, array['admin']));

revoke all on public.camtech_branches, public.camtech_member_branches from anon;
grant select, insert, update, delete on public.camtech_branches to authenticated;
grant select, insert, delete on public.camtech_member_branches to authenticated;
grant execute on function public.camtech_is_branch_member(uuid, uuid) to authenticated;
grant execute on function public.camtech_create_company(text) to authenticated;

commit;
