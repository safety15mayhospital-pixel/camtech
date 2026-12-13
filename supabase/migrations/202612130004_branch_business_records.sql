-- CamTech Phase 12: branch-scoped per-record business sync.
-- One row per business entity (not one encrypted whole-database snapshot).
begin;
create table if not exists public.camtech_business_records (
 company_id uuid not null, branch_id uuid not null,
 entity_type text not null check (entity_type in ('items','bundles','customers','suppliers','technicians','accounts','invoices','quotations','projects','maintenanceTickets','amcContracts','purchases','expenses','treasuryTx','serialRegistry')),
 record_id text not null check (length(trim(record_id)) between 1 and 160),
 payload jsonb not null check (jsonb_typeof(payload)='object'),
 revision bigint not null default 1 check (revision>=1),
 is_deleted boolean not null default false,
 created_by uuid not null references auth.users(id) on delete restrict,
 updated_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(company_id,branch_id,entity_type,record_id),
 foreign key(company_id,branch_id) references public.camtech_branches(company_id,id) on delete cascade
);
create index if not exists camtech_business_records_branch_updated_idx on public.camtech_business_records(company_id,branch_id,updated_at desc);
create index if not exists camtech_business_records_type_idx on public.camtech_business_records(company_id,branch_id,entity_type,is_deleted);
alter table public.camtech_business_records enable row level security;
drop policy if exists camtech_business_records_select on public.camtech_business_records;
create policy camtech_business_records_select on public.camtech_business_records for select to authenticated using (public.camtech_is_branch_member(company_id,branch_id));
revoke all on public.camtech_business_records from anon,authenticated;
grant select on public.camtech_business_records to authenticated;

create or replace function public.camtech_can_write_business_record(p_company_id uuid,p_branch_id uuid,p_entity_type text)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(select 1 from public.camtech_company_members m
 where m.company_id=p_company_id and m.user_id=(select auth.uid()) and m.is_active=true
 and public.camtech_is_branch_member(p_company_id,p_branch_id)
 and (m.role='admin'
  or (m.role='cashier' and p_entity_type in ('items','bundles','customers','suppliers','accounts','invoices','quotations','purchases','expenses','treasuryTx','serialRegistry'))
  or (m.role='tech' and p_entity_type in ('projects','maintenanceTickets'))));
$$;

create or replace function public.camtech_upsert_business_record(
 p_company_id uuid,p_branch_id uuid,p_entity_type text,p_record_id text,p_payload jsonb,
 p_expected_revision bigint default 0,p_is_deleted boolean default false
) returns table(record_revision bigint,record_updated_at timestamptz)
language plpgsql security definer set search_path=''
as $$
declare
 v_uid uuid:=auth.uid(); v_current bigint; v_revision bigint; v_updated timestamptz;
begin
 if v_uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_entity_type not in ('items','bundles','customers','suppliers','technicians','accounts','invoices','quotations','projects','maintenanceTickets','amcContracts','purchases','expenses','treasuryTx','serialRegistry')
 then raise exception 'Unsupported entity type' using errcode='22023'; end if;
 if p_record_id is null or length(trim(p_record_id)) not between 1 and 160 then raise exception 'Invalid record id' using errcode='22023'; end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' then raise exception 'Payload must be a JSON object' using errcode='22023'; end if;
 if p_payload ? 'id' and p_payload->>'id' <> trim(p_record_id) then raise exception 'Payload id does not match record id' using errcode='22023'; end if;
 if p_expected_revision is null or p_expected_revision<0 then raise exception 'Invalid expected revision' using errcode='22023'; end if;
 if not public.camtech_can_write_business_record(p_company_id,p_branch_id,p_entity_type) then raise exception 'Not authorized for this branch and record type' using errcode='42501'; end if;
 select revision into v_current from public.camtech_business_records
 where company_id=p_company_id and branch_id=p_branch_id and entity_type=p_entity_type and record_id=trim(p_record_id) for update;
 if not found then
  if p_expected_revision<>0 then raise exception 'Record missing at expected revision' using errcode='40001'; end if;
  insert into public.camtech_business_records(company_id,branch_id,entity_type,record_id,payload,revision,is_deleted,created_by,updated_by)
  values(p_company_id,p_branch_id,p_entity_type,trim(p_record_id),p_payload,1,p_is_deleted,v_uid,v_uid)
  returning revision,updated_at into v_revision,v_updated;
 else
  if v_current<>p_expected_revision then raise exception 'Revision conflict: expected %, current %',p_expected_revision,v_current using errcode='40001'; end if;
  update public.camtech_business_records set payload=p_payload,revision=revision+1,is_deleted=p_is_deleted,updated_by=v_uid,updated_at=now()
  where company_id=p_company_id and branch_id=p_branch_id and entity_type=p_entity_type and record_id=trim(p_record_id)
  returning revision,updated_at into v_revision,v_updated;
 end if;
 return query select v_revision,v_updated;
end;
$$;
grant execute on function public.camtech_can_write_business_record(uuid,uuid,text) to authenticated;
grant execute on function public.camtech_upsert_business_record(uuid,uuid,text,text,jsonb,bigint,boolean) to authenticated;
commit;
