'use strict';

/**
 * Explicit, conflict-safe per-record synchronization for CamTech tenants.
 * Payloads stay in the encrypted application database; only SHA-256 hashes
 * and server revisions are kept in localStorage as a three-way-merge baseline.
 * This module never auto-runs and never calls the legacy Google/Apps Script sync.
 */
window.CamTechTenantSync = (function () {
  const TYPES = [
    'items', 'bundles', 'customers', 'suppliers', 'technicians', 'accounts',
    'invoices', 'quotations', 'projects', 'maintenanceTickets', 'amcContracts',
    'purchases', 'expenses', 'treasuryTx', 'serialRegistry'
  ];
  const BASELINE_PREFIX = 'camtech_tenant_sync_baseline_v1:';
  const BINDING_KEY = 'camtech_tenant_sync_device_binding_v1';
  let inFlight = false;

  function keyOf(type, id) { return type + ':' + String(id); }

  function stableJson(value) {
    if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
    if (value && typeof value === 'object') {
      return '{' + Object.keys(value).sort().map(key =>
        JSON.stringify(key) + ':' + stableJson(value[key])
      ).join(',') + '}';
    }
    return JSON.stringify(value);
  }

  async function hashRecord(record) {
    const cryptoApi = window.crypto;
    if (!cryptoApi || !cryptoApi.subtle || typeof TextEncoder === 'undefined') {
      throw new Error('هذا الجهاز لا يدعم SHA-256 الآمن المطلوب لمزامنة السجلات.');
    }
    const bytes = new TextEncoder().encode(stableJson(record));
    const digest = await cryptoApi.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function baselineStorageKey(companyId, branchId) {
    return BASELINE_PREFIX + encodeURIComponent(String(companyId)) + ':' + encodeURIComponent(String(branchId));
  }

  function readBaseline(companyId, branchId) {
    let parsed;
    try {
      parsed = JSON.parse(localStorage.getItem(baselineStorageKey(companyId, branchId)) || 'null');
    } catch (_) {
      throw new Error('سجل المزامنة المحلي تالف؛ أوقفنا المزامنة لحماية البيانات.');
    }
    if (parsed == null) return { version: 1, records: {} };
    if (parsed.version !== 1 || !parsed.records || typeof parsed.records !== 'object' || Array.isArray(parsed.records)) {
      throw new Error('إصدار سجل المزامنة المحلي غير معروف؛ أوقفنا المزامنة.');
    }
    for (const [key, value] of Object.entries(parsed.records)) {
      if (!key.includes(':') || !value || !Number.isInteger(Number(value.revision)) ||
          Number(value.revision) < 1 || !/^[a-f0-9]{64}$/.test(String(value.hash || '')) ||
          typeof value.isDeleted !== 'boolean') {
        throw new Error('سجل المزامنة المحلي يحتوي بيانات غير صالحة؛ أوقفنا المزامنة.');
      }
    }
    return parsed;
  }

  function readBinding() {
    let value;
    try { value = JSON.parse(localStorage.getItem(BINDING_KEY) || 'null'); }
    catch (_) { throw new Error('تعذر قراءة ارتباط هذا الجهاز بالشركة والفرع؛ أوقفنا المزامنة.'); }
    if (value == null) return null;
    if (!value.companyId || !value.branchId) throw new Error('ارتباط الشركة والفرع المخزن على الجهاز غير صالح.');
    return value;
  }

  function commitBaseline(companyId, branchId, baseline) {
    if (!companyId || !branchId || !baseline || baseline.version !== 1 ||
        !baseline.records || typeof baseline.records !== 'object') {
      throw new Error('بيانات اعتماد سجل المزامنة غير صالحة.');
    }
    const binding = readBinding();
    if (binding && (binding.companyId !== String(companyId) || binding.branchId !== String(branchId))) {
      throw new Error('هذا الجهاز مرتبط بالفعل بشركة وفرع آخرين. استخدم تثبيتاً مستقلاً لكل فرع حتى لا تختلط البيانات.');
    }
    // Bind first: if the following baseline write fails, retrying the same
    // workspace remains safe and switching tenants stays blocked.
    if (!binding) localStorage.setItem(BINDING_KEY, JSON.stringify({
      companyId: String(companyId), branchId: String(branchId), boundAt: new Date().toISOString()
    }));
    localStorage.setItem(baselineStorageKey(companyId, branchId), JSON.stringify(baseline));
    return true;
  }

  function cloneDatabase(database) {
    return JSON.parse(JSON.stringify(database));
  }

  async function normalizeSyncDatabase(database) {
    const snapshot = cloneDatabase(database);
    const serials = Array.isArray(snapshot.serialRegistry) ? snapshot.serialRegistry : [];
    const seenSerials = new Set();
    for (const record of serials) {
      if (!record || typeof record !== 'object' || Array.isArray(record)) continue;
      const serial = String(record.serial || '').trim();
      if (!serial) throw new Error('يوجد سجل سيريال قديم بدون رقم تسلسلي؛ أوقفنا المزامنة دون تعديل البيانات.');
      const normalized = serial.toUpperCase();
      if (seenSerials.has(normalized)) throw new Error('يوجد سيريال مكرر داخل سجل الأجهزة: ' + serial + '؛ أوقفنا المزامنة دون تعديل البيانات.');
      seenSerials.add(normalized);
      if (record.id == null || !String(record.id).trim()) {
        // Legacy purchase/sale flows stored serialRegistry rows without an id.
        // Derive a deterministic key without rewriting the user's source data.
        const digest = await hashRecord({ serial: normalized });
        record.id = 'SERIAL-' + digest;
      }
    }
    return snapshot;
  }

  function assertSourceUnchanged(sourceSnapshotJson) {
    if (window.APP && window.APP.db && stableJson(window.APP.db) !== sourceSnapshotJson) {
      throw new Error('تم تعديل قاعدة البيانات المحلية أثناء المزامنة؛ أوقفنا العملية. أعد المعاينة ثم المزامنة.');
    }
  }

  async function syncBranch(database, companyId, branchId, options = {}) {
    if (inFlight) throw new Error('توجد مزامنة أخرى قيد التنفيذ على هذا الجهاز.');
    if (!database || typeof database !== 'object' || Array.isArray(database)) {
      throw new Error('قاعدة البيانات المحلية غير صالحة.');
    }
    if (!companyId || !branchId) throw new Error('اختر الشركة والفرع أولاً.');
    const tenant = window.CamTechTenant;
    if (!tenant) throw new Error('وحدة Supabase غير محملة.');
    inFlight = true;
    try {
      if (!(await tenant.isBranchMember(companyId, branchId))) {
        throw new Error('هذا المستخدم ليس عضواً في الفرع المحدد؛ تم إيقاف المزامنة.');
      }
      const binding = readBinding();
      if (binding && (binding.companyId !== String(companyId) || binding.branchId !== String(branchId))) {
        throw new Error('هذا الجهاز مرتبط بشركة وفرع مختلفين. لا يمكن تبديل مساحة العمل على نفس قاعدة البيانات المحلية.');
      }
      const baseline = readBaseline(companyId, branchId);
      if (!binding && Object.keys(baseline.records).length) {
        throw new Error('يوجد خط أساس سابق دون ارتباط جهاز موثوق؛ أوقفنا المزامنة لمنع خلط الشركات والفروع.');
      }
      const originalSnapshot = cloneDatabase(database);
      const sourceSnapshotJson = stableJson(originalSnapshot);
      // Normalize legacy serialRegistry rows on a working copy only. The
      // original in-memory database is not touched during preview or sync.
      const sourceSnapshot = await normalizeSyncDatabase(originalSnapshot);
      const sourceHash = await hashRecord(sourceSnapshot);
      const remoteRows = await tenant.listBusinessRecords(companyId, branchId);
      const localByKey = new Map();
      const remoteByKey = new Map();
      const localHashes = new Map();
      const remoteHashes = new Map();
      const conflicts = [];
      const planPush = [];
      const planPull = [];
      const planRemove = [];
      const pendingRecords = Object.assign({}, baseline.records);
      const stats = {
        uploadedNew: 0, uploadedUpdates: 0, uploadedDeletes: 0,
        downloadedNew: 0, downloadedUpdates: 0, appliedCloudDeletes: 0,
        identical: 0, conflicts: 0
      };

      for (const type of TYPES) {
        const rows = sourceSnapshot[type] == null ? [] : sourceSnapshot[type];
        if (!Array.isArray(rows)) throw new Error('مجموعة البيانات المحلية غير صالحة: ' + type);
        for (const record of rows) {
          if (!record || typeof record !== 'object' || Array.isArray(record) ||
              record.id == null || !String(record.id).trim() ||
              String(record.id).trim() !== String(record.id)) {
            throw new Error('يوجد سجل محلي غير صالح داخل المجموعة: ' + type);
          }
          const key = keyOf(type, record.id);
          if (localByKey.has(key)) throw new Error('يوجد معرّف محلي مكرر: ' + key);
          localByKey.set(key, { type, id: String(record.id), record });
          localHashes.set(key, await hashRecord(record));
        }
      }

      for (const row of remoteRows || []) {
        if (!row || typeof row !== 'object' || !TYPES.includes(row.entity_type) ||
            row.record_id == null || !String(row.record_id).trim() ||
            String(row.record_id).trim() !== String(row.record_id) ||
            !row.payload || typeof row.payload !== 'object' || Array.isArray(row.payload) ||
            (row.payload.id != null && String(row.payload.id) !== String(row.record_id)) ||
            !Number.isInteger(Number(row.revision)) || Number(row.revision) < 1 ||
            typeof row.is_deleted !== 'boolean') {
          throw new Error('وجدنا سجلاً سحابياً غير صالح؛ لم نغيّر أي بيانات.');
        }
        const key = keyOf(row.entity_type, row.record_id);
        if (remoteByKey.has(key)) throw new Error('يوجد سجل سحابي مكرر: ' + key);
        remoteByKey.set(key, row);
        remoteHashes.set(key, await hashRecord(row.payload));
      }

      const allKeys = new Set([
        ...localByKey.keys(), ...remoteByKey.keys(),
        ...Object.keys(baseline.records)
      ]);

      for (const key of allKeys) {
        const local = localByKey.get(key);
        const remote = remoteByKey.get(key);
        const base = baseline.records[key];

        if (local && remote) {
          const localHash = localHashes.get(key);
          const remoteHash = remoteHashes.get(key);
          if (remote.is_deleted) {
            if (base && !base.isDeleted && localHash === base.hash &&
                Number(remote.revision) > Number(base.revision)) {
              planRemove.push({ key, type: local.type, id: local.id });
              pendingRecords[key] = { revision: Number(remote.revision), hash: remoteHash, isDeleted: true };
            } else {
              conflicts.push({ key, reason: 'حذف سحابي يتعارض مع سجل محلي أو لا يملك خط أساس موثوقاً' });
            }
            continue;
          }
          if (localHash === remoteHash) {
            pendingRecords[key] = { revision: Number(remote.revision), hash: remoteHash, isDeleted: false };
            stats.identical++;
            continue;
          }
          if (!base) {
            conflicts.push({ key, reason: 'السجل موجود في الجهاز والسحابة بمحتويين مختلفين ولا يوجد خط أساس للمقارنة' });
            continue;
          }
          const localChanged = localHash !== base.hash;
          const cloudChanged = remoteHash !== base.hash || Number(remote.revision) !== Number(base.revision);
          if (localChanged && !cloudChanged) {
            planPush.push({
              key, type: local.type, id: local.id, payload: local.record,
              expectedRevision: Number(remote.revision), isDeleted: false, kind: 'update'
            });
          } else if (!localChanged && cloudChanged) {
            planPull.push({ key, type: local.type, id: local.id, payload: remote.payload, revision: Number(remote.revision), hash: remoteHash, kind: 'update' });
          } else {
            conflicts.push({ key, reason: 'تم تعديل السجل على الجهاز والسحابة منذ آخر مزامنة' });
          }
          continue;
        }

        if (local && !remote) {
          if (base) {
            conflicts.push({ key, reason: 'السجل المحلي له خط أساس سابق لكنه غير موجود في السحابة' });
          } else {
            planPush.push({
              key, type: local.type, id: local.id, payload: local.record,
              expectedRevision: 0, isDeleted: false, kind: 'new'
            });
          }
          continue;
        }

        if (!local && remote) {
          const remoteHash = remoteHashes.get(key);
          if (remote.is_deleted) {
            pendingRecords[key] = { revision: Number(remote.revision), hash: remoteHash, isDeleted: true };
            continue;
          }
          if (base && !base.isDeleted) {
            const cloudChanged = remoteHash !== base.hash || Number(remote.revision) !== Number(base.revision);
            if (!cloudChanged) {
              planPush.push({
                key, type: remote.entity_type, id: String(remote.record_id),
                payload: remote.payload, expectedRevision: Number(remote.revision),
                isDeleted: true, kind: 'delete'
              });
            } else {
              conflicts.push({ key, reason: 'حذف محلي يتعارض مع تعديل أحدث في السحابة' });
            }
          } else {
            planPull.push({
              key, type: remote.entity_type, id: String(remote.record_id),
              payload: remote.payload, revision: Number(remote.revision),
              hash: remoteHash, kind: 'new'
            });
          }
        }
      }

      stats.conflicts = conflicts.length;
      if (conflicts.length) {
        return { ok: false, conflicts, stats, message: 'توجد تعارضات؛ لم ننفذ أي رفع أو تنزيل أو حذف.' };
      }
      const initialUploadCount = !binding ? planPush.filter(item => item.kind === 'new').length : 0;
      const planned = {
        uploadNew: planPush.filter(item => item.kind === 'new').length,
        uploadUpdates: planPush.filter(item => item.kind === 'update').length,
        uploadDeletes: planPush.filter(item => item.kind === 'delete').length,
        downloadNew: planPull.filter(item => item.kind === 'new').length,
        downloadUpdates: planPull.filter(item => item.kind === 'update').length,
        applyCloudDeletes: planRemove.length
      };
      if (options.dryRun === true) {
        assertSourceUnchanged(sourceSnapshotJson);
        return {
          ok: true, preview: true, requiresInitialAdoption: initialUploadCount > 0,
          initialUploadCount, planned, stats, conflicts: [], sourceHash
        };
      }
      if (initialUploadCount > 0 && options.allowInitialUpload !== true) {
        return {
          ok: false, requiresInitialAdoption: true, initialUploadCount,
          plannedDownloadCount: planPull.length,
          message: 'هذه أول مزامنة لهذا الجهاز. راجع الشركة والفرع ووافق صراحةً على رفع البيانات المحلية قبل المتابعة.'
        };
      }

      // Apply writes only after the complete preflight has found no conflicts.
      // If a network error interrupts this loop, retry is safe: successful writes
      // are discovered as identical on the next pass, and revision checks stop races.
      for (const item of planPush) {
        assertSourceUnchanged(sourceSnapshotJson);
        const result = await tenant.upsertBusinessRecord(
          companyId, branchId, item.type, item.payload,
          item.expectedRevision, item.isDeleted
        );
        const revision = Number(result && result.record_revision);
        if (!Number.isInteger(revision) || revision < 1) {
          throw new Error('لم نستلم رقم مراجعة صحيحاً من Supabase للسجل ' + item.key);
        }
        const hash = await hashRecord(item.payload);
        pendingRecords[item.key] = { revision, hash, isDeleted: item.isDeleted };
        // Persist each successful remote write's baseline immediately. If the
        // connection drops mid-batch or local data changes, retry can safely
        // continue without treating already-written records as unknown conflicts.
        commitBaseline(companyId, branchId, { version: 1, records: Object.assign({}, pendingRecords) });
        if (item.kind === 'new') stats.uploadedNew++;
        else if (item.kind === 'delete') stats.uploadedDeletes++;
        else stats.uploadedUpdates++;
      }

      assertSourceUnchanged(sourceSnapshotJson);
      const nextDatabase = cloneDatabase(sourceSnapshot);
      for (const item of planPull) {
        if (!Array.isArray(nextDatabase[item.type])) nextDatabase[item.type] = [];
        const index = nextDatabase[item.type].findIndex(row => row && String(row.id) === item.id);
        const record = cloneDatabase(item.payload);
        if (index >= 0) nextDatabase[item.type][index] = record;
        else nextDatabase[item.type].push(record);
        pendingRecords[item.key] = { revision: item.revision, hash: item.hash, isDeleted: false };
        if (item.kind === 'new') stats.downloadedNew++;
        else stats.downloadedUpdates++;
      }
      for (const item of planRemove) {
        nextDatabase[item.type] = (nextDatabase[item.type] || []).filter(row => !row || String(row.id) !== item.id);
        stats.appliedCloudDeletes++;
      }

      return {
        ok: true,
        database: nextDatabase,
        databaseChanged: planPull.length > 0 || planRemove.length > 0,
        baseline: { version: 1, records: pendingRecords },
        stats,
        conflicts: [],
        sourceHash
      };
    } finally {
      inFlight = false;
    }
  }

  return Object.freeze({ syncBranch, commitBaseline, stableJson, hashDatabase: hashRecord });
})();
