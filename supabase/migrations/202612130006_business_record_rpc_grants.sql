-- CamTech Phase 14: close default PUBLIC execution on privileged business-record RPCs.
-- PostgreSQL grants EXECUTE on newly created functions to PUBLIC by default.
-- Keep the authorization helper private; expose only the guarded write RPC to signed-in users.
begin;

revoke all on function public.camtech_can_write_business_record(uuid,uuid,text)
  from public, anon, authenticated;

revoke all on function public.camtech_upsert_business_record(uuid,uuid,text,text,jsonb,bigint,boolean)
  from public, anon;

grant execute on function public.camtech_upsert_business_record(uuid,uuid,text,text,jsonb,bigint,boolean)
  to authenticated;

commit;
