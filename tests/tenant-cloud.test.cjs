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
  ['branch record reads are paginated with stable immutable key ordering', /\.range\(offset, offset \+ pageSize - 1\)/.test(source) && /offset \+= pageSize/.test(source) && /\.order\('entity_type', \{ ascending: true \}\)[\s\S]*?\.order\('record_id', \{ ascending: true \}\)/.test(source)],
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

(async () => {
  const storage = new Map([['camtech_supabase_public_config_v1', JSON.stringify({
    url: 'https://example.supabase.co', anonKey: 'sb_publishable_test'
  })]]);
  let branchAllowed = false;
  let cloudRows = [];
  const mockClient = {
    rpc: async (name) => {
      if (name === 'camtech_is_branch_member') return { data: branchAllowed, error: null };
      throw new Error('Unexpected RPC: ' + name);
    },
    from: (table) => {
      if (table !== 'camtech_business_records') throw new Error('Unexpected table: ' + table);
      const query = {
        select() { return this; }, eq() { return this; }, order() { return this; },
        range() { return this; },
        then(resolve, reject) { return Promise.resolve({ data: cloudRows, error: null }).then(resolve, reject); }
      };
      return query;
    }
  };
  const sandbox = {
    window: { supabase: { createClient: () => mockClient } },
    process,
    localStorage: {
      getItem: key => storage.has(key) ? storage.get(key) : null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    },
    URL, Promise, Map, Set, JSON, String, Number, Boolean, Object, Array, Error
  };
  vm.runInNewContext(source, sandbox);
  const tenant = sandbox.window.CamTechTenant;
  let denied = false;
  try {
    await tenant.previewBranchSync({ items: [] }, 'company-1', 'branch-1');
  } catch (error) {
    denied = /ليس لديك صلاحية/.test(error.message);
  }
  if (!denied) throw new Error('Preview must stop when branch membership is denied');
  branchAllowed = true;
  cloudRows = [];
  const duplicateReport = await tenant.previewBranchSync({
    items: [{ id: 'same' }, { id: 'same' }]
  }, 'company-1', 'branch-1');
  if (duplicateReport.duplicateLocalIds !== 1 || duplicateReport.conflicts !== 1) {
    throw new Error('Duplicate local IDs must be reported as conflicts');
  }
  const malformedReport = await tenant.previewBranchSync({
    items: { not: 'an array' }, customers: [null, { name: 'missing id' }]
  }, 'company-1', 'branch-1');
  if (malformedReport.invalidCollections !== 1 || malformedReport.invalidLocal !== 2) {
    throw new Error('Malformed collections and records must be counted');
  }
  cloudRows = [
    { entity_type: 'items', record_id: 'bad-payload', payload: null, is_deleted: false },
    { entity_type: 'items', record_id: 'duplicate-cloud', payload: { id: 'duplicate-cloud' }, is_deleted: false },
    { entity_type: 'items', record_id: 'duplicate-cloud', payload: { id: 'duplicate-cloud' }, is_deleted: false }
  ];
  const cloudReport = await tenant.previewBranchSync({ items: [] }, 'company-1', 'branch-1');
  if (cloudReport.invalidCloud !== 1 || cloudReport.duplicateCloudRecords !== 1 || cloudReport.conflicts !== 1 ||
      cloudReport.byType.items.duplicateCloudRecords !== 1 || cloudReport.byType.items.conflicts !== 1 ||
      Object.entries(cloudReport.byType).some(([type, counts]) => type !== 'items' && (counts.duplicateCloudRecords !== 0 || counts.conflicts !== 0))) {
    throw new Error('Malformed and duplicate cloud records must be reported only in their own entity type: ' + JSON.stringify(cloudReport));
  }
  console.log('PASS runtime branch preview rejects unauthorized users and reports duplicate/malformed local data');
})().catch(error => { console.error('FAIL runtime branch preview:', error); process.exitCode = 1; });
