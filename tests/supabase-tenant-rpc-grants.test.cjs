'use strict';
const fs=require('node:fs');
const path=require('node:path');
const sql=fs.readFileSync(path.join(__dirname,'..','supabase/migrations/202612130007_tenant_rpc_grants.sql'),'utf8');
const functions=[
  ['camtech_is_member(uuid)','public, anon'],
  ['camtech_has_role(uuid,text[])','public, anon'],
  ['camtech_create_company(text)','public, anon'],
  ['camtech_is_branch_member(uuid,uuid)','public, anon']
];
for(const [signature,roles] of functions){
  const revoke='revoke all on function public.'+signature;
  const grant='grant execute on function public.'+signature;
  const ok=sql.includes(revoke)&&sql.includes('from '+roles)&&sql.includes(grant)&&sql.includes('to authenticated');
  console.log((ok?'PASS ':'FAIL ')+'tenant RPC grants: '+signature);
  if(!ok)process.exitCode=1;
}
