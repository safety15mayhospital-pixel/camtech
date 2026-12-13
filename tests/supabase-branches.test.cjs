'use strict';
const fs = require('node:fs');
const path = require('node:path');
const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/202612130003_company_branches.sql'), 'utf8');
const checks = [
  ['branch table scoped to company', /create table if not exists public\.camtech_branches/i.test(sql) && /unique \(company_id, code\)/i.test(sql)],
  ['one main branch per company', /camtech_one_main_branch_per_company/i.test(sql)],
  ['member branch assignment has composite company foreign keys', /foreign key \(company_id, branch_id\)/i.test(sql) && /foreign key \(company_id, user_id\)/i.test(sql)],
  ['existing companies receive a main branch', /insert into public\.camtech_branches[\s\S]*?where not exists/i.test(sql)],
  ['new company bootstrap creates main branch', /function public\.camtech_create_company[\s\S]*?insert into public\.camtech_branches/i.test(sql)],
  ['branch membership helper exists', /function public\.camtech_is_branch_member/i.test(sql)],
  ['branch RLS enabled', (sql.match(/enable row level security/gi) || []).length >= 2],
  ['only admins create and update branches', /camtech_branches_insert[\s\S]*?camtech_has_role\(company_id, array\['admin'\]\)/i.test(sql)],
  ['main branch cannot be deleted', /is_main = false/i.test(sql)],
  ['anonymous access revoked', /from anon/i.test(sql)]
];
for (const [name, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (!ok) process.exitCode = 1;
}
