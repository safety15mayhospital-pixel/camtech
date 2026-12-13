'use strict';
const fs = require('fs');
const path = require('path');
const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/202612130001_camtech_multitenant_rls.sql'), 'utf8');
const checks = [
  ['tenant companies table', /create table if not exists public\.camtech_companies/i.test(sql)],
  ['company membership table', /create table if not exists public\.camtech_company_members/i.test(sql)],
  ['allowed roles constrained', /role in \('admin','cashier','tech'\)/i.test(sql)],
  ['encrypted envelope required', /camtech-cloud-sync/i.test(sql) && /AES-256-GCM/i.test(sql)],
  ['RLS enabled on all tenant tables', (sql.match(/enable row level security/gi) || []).length >= 4],
  ['tenant membership helper', /function public\.camtech_is_member/i.test(sql)],
  ['role helper', /function public\.camtech_has_role/i.test(sql)],
  ['atomic company bootstrap', /function public\.camtech_create_company/i.test(sql)],
  ['anonymous access revoked', /from anon/i.test(sql)],
  ['service role not embedded', !/service_role\s*[:=]\s*['"][^'"]+/i.test(sql)]
];
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) process.exitCode = 1; }
