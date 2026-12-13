'use strict';
const fs=require('node:fs');
const path=require('node:path');
const sql=fs.readFileSync(path.join(__dirname,'..','supabase/migrations/202612130004_branch_business_records.sql'),'utf8');
const writeLockSql=fs.readFileSync(path.join(__dirname,'..','supabase/migrations/202612130005_business_record_write_lock.sql'),'utf8');
const grantsSql=fs.readFileSync(path.join(__dirname,'..','supabase/migrations/202612130006_business_record_rpc_grants.sql'),'utf8');
const checks=[
 ['business records are scoped by company and branch',/primary key\(company_id,branch_id,entity_type,record_id\)/i.test(sql)&&/foreign key\(company_id,branch_id\)/i.test(sql)],
 ['records are individual JSON objects, not a whole database envelope',/payload jsonb not null check \(jsonb_typeof\(payload\)='object'\)/i.test(sql)&&!/camtech_encrypted_sync_state/i.test(sql)],
 ['branch membership is required to read records',/camtech_is_branch_member\(company_id,branch_id\)/i.test(sql)],
 ['direct client writes are revoked',/revoke all on public\.camtech_business_records from anon,authenticated/i.test(sql)],
 ['writes are restricted by company role and entity type',/camtech_can_write_business_record/i.test(sql)&&/m\.role='cashier'/i.test(sql)&&/m\.role='tech'/i.test(sql)],
 ['writes use an authenticated server-side RPC',/camtech_upsert_business_record/i.test(sql)&&/auth\.uid\(\)/i.test(sql)],
 ['record identifiers are stable and validated',/p_payload->>'id' <> trim\(p_record_id\)/i.test(sql)],
 ['optimistic concurrency rejects stale revisions',/v_current<>p_expected_revision/i.test(sql)&&/errcode='40001'/i.test(sql)],
 ['concurrent writes to the same logical record are serialized with a transaction-scoped advisory lock',/pg_advisory_xact_lock\(hashtextextended\(/i.test(writeLockSql)],
 ['deletes can be represented as tombstones',/is_deleted boolean not null default false/i.test(sql)&&/p_is_deleted boolean default false/i.test(sql)],
 ['privileged authorization helper is not executable by client roles',grantsSql.includes('revoke all on function public.camtech_can_write_business_record(uuid,uuid,text)')&&/from public, anon, authenticated/i.test(grantsSql)],
 ['write RPC is revoked from PUBLIC and anon then granted only to authenticated',grantsSql.includes('revoke all on function public.camtech_upsert_business_record(uuid,uuid,text,text,jsonb,bigint,boolean)')&&/from public, anon/i.test(grantsSql)&&grantsSql.includes('grant execute on function public.camtech_upsert_business_record(uuid,uuid,text,text,jsonb,bigint,boolean)')&&/to authenticated/i.test(grantsSql)]
];
for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)process.exitCode=1;}
