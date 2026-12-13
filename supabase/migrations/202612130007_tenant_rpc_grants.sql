-- CamTech Phase 15: close default PUBLIC execution on tenant/branch SECURITY DEFINER helpers.
-- RLS policies call these helpers as authenticated; clients do not need anon/PUBLIC access.
begin;

revoke all on function public.camtech_is_member(uuid)
  from public, anon;
revoke all on function public.camtech_has_role(uuid,text[])
  from public, anon;
revoke all on function public.camtech_create_company(text)
  from public, anon;
revoke all on function public.camtech_is_branch_member(uuid,uuid)
  from public, anon;

grant execute on function public.camtech_is_member(uuid)
  to authenticated;
grant execute on function public.camtech_has_role(uuid,text[])
  to authenticated;
grant execute on function public.camtech_create_company(text)
  to authenticated;
grant execute on function public.camtech_is_branch_member(uuid,uuid)
  to authenticated;

commit;
