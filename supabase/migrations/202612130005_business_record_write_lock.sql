-- CamTech Phase 13: serialize writes per business record.
-- Prevent concurrent first-time inserts from racing into a unique-key violation.
begin;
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
 -- Serialize concurrent first writes and updates to the same logical record.
 perform pg_advisory_xact_lock(hashtextextended(p_company_id::text || ':' || p_branch_id::text || ':' || p_entity_type || ':' || trim(p_record_id), 0));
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
commit;
