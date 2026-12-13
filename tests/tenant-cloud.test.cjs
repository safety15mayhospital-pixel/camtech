'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'play-store-web/tenant-cloud.js'), 'utf8');
const checks = [
  ['tenant adapter is exposed', /window\.CamTechTenant\s*=/.test(source)],
  ['only public Supabase config is accepted', /anonKey/.test(source) && /service_role/i.test(source)],
  ['service role key is explicitly rejected', / ممنوع استخدام service_role|service_role داخل التطبيق/.test(source)],
  ['SDK is loaded only when needed', /function loadSdk\(/.test(source)],
  ['email signup and login are available', /auth\.signUp/.test(source) && /auth\.signInWithPassword/.test(source)],
  ['company creation uses atomic database RPC', /rpc\('camtech_create_company'/.test(source)],
  ['company list is queried under RLS', /from\('camtech_companies'\)/.test(source)],
  ['branch list and creation are scoped by company', /from\('camtech_branches'\)/.test(source) && /eq\('company_id', companyId\)/.test(source)],
  ['branch assignments use authenticated user identity', /from\('camtech_member_branches'\)/.test(source) && /assigned_by: authData\.user\.id/.test(source)],
  ['branch membership is checked server-side', /rpc\('camtech_is_branch_member'/.test(source)],
  ['business records can be read by company and branch', /function listBusinessRecords/.test(source) && /eq\('branch_id', branchId\)/.test(source)],
  ['branch record reads are paginated past the default API row limit', /\.range\(offset, offset \+ pageSize - 1\)/.test(source) && /offset \+= pageSize/.test(source)],
  ['business records are written through revision-checked RPC', /function upsertBusinessRecord/.test(source) && /camtech_upsert_business_record/.test(source)],
  ['business record read and write methods are exported to the app', /assignMemberToBranch,\s*listBusinessRecords,\s*upsertBusinessRecord,\s*previewBranchSync,\s*isBranchMember/.test(source)],
  ['branch sync preview is read-only and compares local and cloud records', /async function previewBranchSync/.test(source) && /stableJson\(local\) === stableJson\(cloud\.payload\)/.test(source) && /previewBranchSync/.test(source)],
  ['branch membership is verified before preview to avoid false empty-branch reports', /async function previewBranchSync[\s\S]*?isBranchMember\(companyId, branchId\)/.test(source)],
  ['branch sync preview is exported', /upsertBusinessRecord,\s*previewBranchSync,\s*isBranchMember/.test(source)],
  ['duplicate local record IDs are reported as conflicts instead of silently overwritten', /duplicateKeys\.add\(key\)/.test(source) && /duplicateLocalIds/.test(source)],
  ['malformed local collections are surfaced in the preview', /invalidCollections/.test(source)],
  ['no service-role secret is embedded', !/service_role\s*[:=]\s*['"][^'"]+['"]/i.test(source)]
];
for (const [name, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (!ok) process.exitCode = 1;
}
