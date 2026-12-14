'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const source = fs.readFileSync(path.join(__dirname, '..', 'tenant-sync.js'), 'utf8');
const storage = new Map();
let allowed = true;
let remoteRows = [];
let writeCalls = [];
let duringListRead = null;

const tenant = {
  async isBranchMember() { return allowed; },
  async listBusinessRecords() {
    const snapshot = JSON.parse(JSON.stringify(remoteRows));
    if (duringListRead) { const action = duringListRead; duringListRead = null; action(); }
    return snapshot;
  },
  async upsertBusinessRecord(companyId, branchId, type, payload, expectedRevision, isDeleted) {
    writeCalls.push({ type, id: payload.id, expectedRevision, isDeleted });
    const index = remoteRows.findIndex(row => row.entity_type === type && row.record_id === String(payload.id));
    if (index < 0) {
      assert.equal(expectedRevision, 0, 'new cloud records must use revision zero');
      const row = {
        entity_type: type, record_id: String(payload.id), payload: JSON.parse(JSON.stringify(payload)),
        revision: 1, is_deleted: Boolean(isDeleted)
      };
      remoteRows.push(row);
      return { record_revision: 1 };
    }
    assert.equal(remoteRows[index].revision, expectedRevision, 'updates must use the observed revision');
    remoteRows[index] = {
      ...remoteRows[index], payload: JSON.parse(JSON.stringify(payload)),
      revision: expectedRevision + 1, is_deleted: Boolean(isDeleted)
    };
    return { record_revision: expectedRevision + 1 };
  }
};

const sandbox = {
  window: { CamTechTenant: tenant, crypto: webcrypto },
  localStorage: {
    getItem(key) { return storage.has(key) ? storage.get(key) : null; },
    setItem(key, value) { storage.set(key, value); },
    removeItem(key) { storage.delete(key); }
  },
  TextEncoder, Uint8Array, JSON, Object, Array, Map, Set, String, Number, Boolean,
  Promise, Error, Math, encodeURIComponent
};
vm.runInNewContext(source, sandbox);
const sync = sandbox.window.CamTechTenantSync;

(async () => {
  // A first-time same-ID mismatch is never silently overwritten.
  remoteRows = [{ entity_type: 'items', record_id: 'SAME', payload: { id: 'SAME', name: 'Cloud' }, revision: 1, is_deleted: false }];
  let result = await sync.syncBranch({ items: [{ id: 'SAME', name: 'Local' }] }, 'company-A', 'branch-A');
  assert.equal(result.ok, false);
  assert.equal(result.conflicts.length, 1);
  assert.equal(writeCalls.length, 0);

  // First sync requires explicit approval before uploading local-only data.
  let db = {
    items: [{ id: 'I-1', name: 'Local item' }],
    customers: [],
    invoices: []
  };
  remoteRows = [{
    entity_type: 'customers', record_id: 'C-1',
    payload: { id: 'C-1', name: 'Cloud customer' }, revision: 4, is_deleted: false
  }];
  result = await sync.syncBranch(db, 'company-A', 'branch-A', { dryRun: true });
  assert.equal(result.ok, true);
  assert.equal(result.preview, true);
  assert.equal(result.planned.uploadNew, 1);
  assert.equal(writeCalls.length, 0);
  result = await sync.syncBranch(db, 'company-A', 'branch-A');
  assert.equal(result.ok, false);
  assert.equal(result.requiresInitialAdoption, true);
  assert.equal(result.initialUploadCount, 1);
  result = await sync.syncBranch(db, 'company-A', 'branch-A', { allowInitialUpload: true });
  assert.equal(result.ok, true);
  assert.equal(result.stats.uploadedNew, 1);
  assert.equal(result.stats.downloadedNew, 1);
  assert.equal(remoteRows.find(x => x.record_id === 'I-1').revision, 1);
  db = result.database;
  sync.commitBaseline('company-A', 'branch-A', result.baseline);
  assert.equal(db.customers[0].name, 'Cloud customer');

  // Legacy serialRegistry rows have no id in existing purchase/sale data.
  // Preview and sync derive a stable key without mutating the original database.
  const legacySerialDb = { serialRegistry: [{ serial: 'SN-LEGACY-001', status: 'in_stock' }] };
  result = await sync.syncBranch(legacySerialDb, 'company-A', 'branch-A', { dryRun: true });
  assert.equal(result.ok, true);
  assert.equal(result.planned.uploadNew, 1);
  assert.equal(legacySerialDb.serialRegistry[0].id, undefined);
  result = await sync.syncBranch(legacySerialDb, 'company-A', 'branch-A');
  assert.equal(result.ok, true);
  assert.equal(result.stats.uploadedNew, 1);
  assert.match(result.database.serialRegistry[0].id, /^SERIAL-[a-f0-9]{64}$/);
  assert.equal(remoteRows.find(x => x.entity_type === 'serialRegistry').record_id, result.database.serialRegistry[0].id);
  sync.commitBaseline('company-A', 'branch-A', result.baseline);

  // Duplicate legacy serial numbers are rejected before any cloud write.
  const writesBeforeDuplicateSerial = writeCalls.length;
  await assert.rejects(
    () => sync.syncBranch({ serialRegistry: [
      { serial: 'SN-DUPLICATE', status: 'in_stock' },
      { serial: 'sn-duplicate', status: 'in_stock' }
    ] }, 'company-A', 'branch-A'),
    /سيريال مكرر/
  );
  assert.equal(writeCalls.length, writesBeforeDuplicateSerial);

  // A local-only change updates cloud with an optimistic revision check.
  db.items[0].name = 'Local edit';
  result = await sync.syncBranch(db, 'company-A', 'branch-A');
  assert.equal(result.ok, true);
  assert.equal(result.stats.uploadedUpdates, 1);
  assert.equal(writeCalls.at(-1).expectedRevision, 1);
  assert.equal(remoteRows.find(x => x.record_id === 'I-1').revision, 2);
  db = result.database;
  sync.commitBaseline('company-A', 'branch-A', result.baseline);

  // A cloud-only change is downloaded when local still matches the baseline.
  const cloudItem = remoteRows.find(x => x.record_id === 'I-1');
  cloudItem.payload.name = 'Cloud edit';
  cloudItem.revision = 3;
  result = await sync.syncBranch(db, 'company-A', 'branch-A');
  assert.equal(result.ok, true);
  assert.equal(result.stats.downloadedUpdates, 1);
  assert.equal(result.database.items[0].name, 'Cloud edit');
  db = result.database;
  sync.commitBaseline('company-A', 'branch-A', result.baseline);

  // Simultaneous edits stop the whole sync before any write.
  db.items[0].name = 'Device conflict';
  cloudItem.payload.name = 'Cloud conflict';
  cloudItem.revision = 4;
  const beforeWrites = writeCalls.length;
  result = await sync.syncBranch(db, 'company-A', 'branch-A');
  assert.equal(result.ok, false);
  assert.equal(result.conflicts.length, 1);
  assert.equal(writeCalls.length, beforeWrites);

  // A local deletion becomes a revision-checked cloud tombstone.
  db.items[0].name = 'Cloud edit';
  cloudItem.payload.name = 'Cloud edit';
  cloudItem.revision = 3;
  sync.commitBaseline('company-A', 'branch-A', {
    version: 1,
    records: {
      'items:I-1': { revision: 3, hash: await syncHash(sync, { id: 'I-1', name: 'Cloud edit' }), isDeleted: false },
      'customers:C-1': { revision: 4, hash: await syncHash(sync, { id: 'C-1', name: 'Cloud customer' }), isDeleted: false }
    }
  });
  db.items = [];
  result = await sync.syncBranch(db, 'company-A', 'branch-A');
  assert.equal(result.ok, true);
  assert.equal(result.stats.uploadedDeletes, 1);
  assert.equal(remoteRows.find(x => x.record_id === 'I-1').is_deleted, true);
  sync.commitBaseline('company-A', 'branch-A', result.baseline);

  // A cloud tombstone removes an unchanged local record in the bound branch.
  const z = { id: 'I-Z', name: 'Delete me' };
  remoteRows.push({ entity_type: 'items', record_id: 'I-Z', payload: z, revision: 1, is_deleted: false });
  let dbZ = { items: [z], customers: [{ id: 'C-1', name: 'Cloud customer' }] };
  result = await sync.syncBranch(dbZ, 'company-A', 'branch-A');
  assert.equal(result.ok, true);
  sync.commitBaseline('company-A', 'branch-A', result.baseline);
  remoteRows.find(x => x.record_id === 'I-Z').is_deleted = true;
  remoteRows.find(x => x.record_id === 'I-Z').revision = 2;
  result = await sync.syncBranch(dbZ, 'company-A', 'branch-A');
  assert.equal(result.ok, true);
  assert.equal(result.stats.appliedCloudDeletes, 1);
  assert.equal(result.database.items.length, 0);

  // Membership denial and malformed cloud data fail closed.
  allowed = false;
  await assert.rejects(() => sync.syncBranch({ items: [] }, 'company-A', 'branch-A'), /ليس عضواً/);
  allowed = true;
  const validRows = remoteRows;
  remoteRows = [{ entity_type: 'items', record_id: 'BAD', payload: null, revision: 1, is_deleted: false }];
  const countBeforeMalformed = writeCalls.length;
  await assert.rejects(() => sync.syncBranch({ items: [{ id: 'LOCAL' }] }, 'company-A', 'branch-A'), /غير صالح/);
  assert.equal(writeCalls.length, countBeforeMalformed);
  remoteRows = validRows;

  // A bound installation cannot be redirected to another company or branch.
  await assert.rejects(() => sync.syncBranch({ items: [] }, 'company-B', 'branch-B'), /مرتبط/);

  // Changes made while the cloud read is in flight must stop before any write.
  const changingDb = { items: [{ id: 'I-CHANGING', name: 'Before' }] };
  sandbox.window.APP = { db: changingDb };
  remoteRows = [];
  const writesBeforeConcurrentEdit = writeCalls.length;
  duringListRead = () => { changingDb.items[0].name = 'Changed during sync'; };
  await assert.rejects(
    () => sync.syncBranch(changingDb, 'company-A', 'branch-A'),
    /تم تعديل قاعدة البيانات المحلية أثناء المزامنة/
  );
  assert.equal(writeCalls.length, writesBeforeConcurrentEdit);

  console.log('PASS tenant sync: read-only preview, adoption approval, tenant binding, upload/download, three-way updates, conflict stop, tombstones, RLS gate, malformed rows, concurrent local edit guard');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

async function syncHash(module, value) {
  const bytes = new TextEncoder().encode(module.stableJson(value));
  const digest = await webcrypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
