'use strict';

/**
 * CamTech tenant adapter.
 * Optional Supabase Auth + company/branch metadata only.
 * It deliberately does NOT sync business records or claim branch-level data isolation.
 * Never put a service_role key in this browser module.
 */
window.CamTechTenant = (function () {
  const CONFIG_KEY = 'camtech_supabase_public_config_v1';
  const SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
  let sdkPromise = null;
  let client = null;

  function readConfig() {
    try {
      const value = JSON.parse(localStorage.getItem(CONFIG_KEY) || 'null');
      if (!value || typeof value.url !== 'string' || typeof value.anonKey !== 'string') return null;
      return { url: value.url.trim().replace(/\/$/, ''), anonKey: value.anonKey.trim() };
    } catch (_) { return null; }
  }

  function validateConfig(url, anonKey) {
    let parsed;
    try { parsed = new URL(String(url || '').trim()); } catch (_) { throw new Error('رابط Supabase غير صحيح'); }
    if (parsed.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(parsed.hostname)) {
      throw new Error('يجب استخدام رابط HTTPS لمشروع Supabase');
    }
    if (!String(anonKey || '').trim()) throw new Error('مفتاح anon / publishable مطلوب');
    if (/service_role/i.test(String(anonKey))) throw new Error('ممنوع استخدام service_role داخل التطبيق');
    return { url: parsed.origin, anonKey: String(anonKey).trim() };
  }

  function configure(url, anonKey) {
    const config = validateConfig(url, anonKey);
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    client = null;
    return { configured: true, url: config.url };
  }

  function clearConfig() {
    localStorage.removeItem(CONFIG_KEY);
    client = null;
  }

  function loadSdk() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve(window.supabase);
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SDK_URL;
      script.async = true;
      script.onload = () => window.supabase && window.supabase.createClient
        ? resolve(window.supabase) : reject(new Error('تعذر تحميل مكتبة Supabase'));
      script.onerror = () => reject(new Error('تعذر الاتصال لتحميل مكتبة Supabase'));
      document.head.appendChild(script);
    }).catch(error => { sdkPromise = null; throw error; });
    return sdkPromise;
  }

  async function getClient() {
    if (client) return client;
    const config = readConfig();
    if (!config) throw new Error('لم يتم إعداد اتصال Supabase');
    const sdk = await loadSdk();
    client = sdk.createClient(config.url, config.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    return client;
  }

  async function signUp(email, password) {
    const c = await getClient();
    const { data, error } = await c.auth.signUp({ email: String(email || '').trim(), password: String(password || '') });
    if (error) throw error;
    return data;
  }

  async function signIn(email, password) {
    const c = await getClient();
    const { data, error } = await c.auth.signInWithPassword({ email: String(email || '').trim(), password: String(password || '') });
    if (error) throw error;
    return data;
  }

  async function signOut() {
    const c = await getClient();
    const { error } = await c.auth.signOut();
    if (error) throw error;
  }

  async function getSession() {
    const c = await getClient();
    const { data, error } = await c.auth.getSession();
    if (error) throw error;
    return data.session;
  }

  async function listCompanies() {
    const c = await getClient();
    const { data, error } = await c.from('camtech_companies')
      .select('id,name,created_at').order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function createCompany(name) {
    const c = await getClient();
    const { data, error } = await c.rpc('camtech_create_company', { p_name: String(name || '').trim() });
    if (error) throw error;
    return data;
  }

  async function listBranches(companyId) {
    if (!companyId) throw new Error('معرّف الشركة مطلوب');
    const c = await getClient();
    const { data, error } = await c.from('camtech_branches')
      .select('id,company_id,name,code,is_main,is_active')
      .eq('company_id', companyId).order('is_main', { ascending: false }).order('name');
    if (error) throw error;
    return data || [];
  }

  async function createBranch(companyId, name, code) {
    if (!companyId) throw new Error('معرّف الشركة مطلوب');
    const c = await getClient();
    const { data: authData, error: authError } = await c.auth.getUser();
    if (authError) throw authError;
    if (!authData.user) throw new Error('يجب تسجيل الدخول أولاً');
    const { data, error } = await c.from('camtech_branches').insert({
      company_id: companyId, name: String(name || '').trim(),
      code: String(code || '').trim().toUpperCase(), created_by: authData.user.id
    }).select('id,company_id,name,code,is_main,is_active').single();
    if (error) throw error;
    return data;
  }

  async function assignMemberToBranch(companyId, branchId, userId) {
    if (!companyId || !branchId || !userId) throw new Error('بيانات الشركة والفرع والموظف مطلوبة');
    const c = await getClient();
    const { data: authData, error: authError } = await c.auth.getUser();
    if (authError) throw authError;
    if (!authData.user) throw new Error('يجب تسجيل الدخول أولاً');
    const { error } = await c.from('camtech_member_branches').upsert({
      company_id: companyId, branch_id: branchId, user_id: userId, assigned_by: authData.user.id
    }, { onConflict: 'company_id,branch_id,user_id', ignoreDuplicates: true });
    if (error) throw error;
  }

  async function listBusinessRecords(companyId, branchId, entityType, updatedAfter) {
    if (!companyId || !branchId) throw new Error('معرّف الشركة والفرع مطلوبان');
    const c = await getClient();
    const rows = [];
    const pageSize = 1000;
    for (let offset = 0; ; offset += pageSize) {
      let query = c.from('camtech_business_records')
        .select('company_id,branch_id,entity_type,record_id,payload,revision,is_deleted,created_at,updated_at')
        .eq('company_id', companyId).eq('branch_id', branchId)
        // Stable key ordering prevents concurrent updates from shifting offset pages.
        .order('entity_type', { ascending: true })
        .order('record_id', { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (entityType) query = query.eq('entity_type', String(entityType));
      if (updatedAfter) query = query.gt('updated_at', String(updatedAfter));
      const { data, error } = await query;
      if (error) throw error;
      rows.push(...(data || []));
      if (!data || data.length < pageSize) break;
    }
    return rows;
  }

  async function upsertBusinessRecord(companyId, branchId, entityType, record, expectedRevision = 0, isDeleted = false) {
    if (!companyId || !branchId || !entityType || !record || typeof record !== 'object' || !record.id) {
      throw new Error('بيانات الشركة والفرع ونوع السجل ومعرّف السجل مطلوبة');
    }
    const c = await getClient();
    const { data, error } = await c.rpc('camtech_upsert_business_record', {
      p_company_id: companyId,
      p_branch_id: branchId,
      p_entity_type: String(entityType),
      p_record_id: String(record.id),
      p_payload: record,
      p_expected_revision: Number(expectedRevision) || 0,
      p_is_deleted: Boolean(isDeleted)
    });
    if (error) throw error;
    return Array.isArray(data) ? data[0] : data;
  }

  function stableJson(value) {
    if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
    if (value && typeof value === 'object') {
      return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stableJson(value[key])).join(',') + '}';
    }
    return JSON.stringify(value);
  }

  async function previewBranchSync(database, companyId, branchId) {
    if (!database || typeof database !== 'object' || Array.isArray(database)) throw new Error('قاعدة البيانات المحلية غير صالحة');
    if (!companyId || !branchId) throw new Error('اختر الشركة والفرع أولاً');
    // Do not let an RLS-filtered empty response masquerade as an empty cloud branch.
    if (!(await isBranchMember(companyId, branchId))) throw new Error('ليس لديك صلاحية الوصول إلى هذا الفرع؛ أوقفنا المعاينة لحماية البيانات');
    const entityTypes = ['items','bundles','customers','suppliers','technicians','accounts','invoices','quotations','projects','maintenanceTickets','amcContracts','purchases','expenses','treasuryTx','serialRegistry'];
    const remote = await listBusinessRecords(companyId, branchId);
    const report = { localOnly: 0, cloudOnly: 0, identical: 0, conflicts: 0, invalidLocal: 0, invalidCollections: 0, duplicateLocalIds: 0, invalidCloud: 0, duplicateCloudRecords: 0, deletedInCloud: 0, byType: {} };
    const remoteByKey = new Map();
    const duplicateCloudKeys = new Set();
    for (const row of remote) {
      if (!row || typeof row !== 'object' || !entityTypes.includes(row.entity_type) ||
          row.record_id == null || !String(row.record_id).trim() ||
          String(row.record_id).trim() !== String(row.record_id) ||
          !row.payload || typeof row.payload !== 'object' || Array.isArray(row.payload) ||
          (row.payload.id != null && String(row.payload.id) !== String(row.record_id))) {
        report.invalidCloud++;
        continue;
      }
      const key = row.entity_type + ':' + String(row.record_id);
      if (remoteByKey.has(key)) {
        if (!duplicateCloudKeys.has(key)) report.duplicateCloudRecords++;
        duplicateCloudKeys.add(key);
      } else {
        remoteByKey.set(key, row);
      }
    }
    for (const type of entityTypes) {
      const rawRows = database[type];
      if (rawRows != null && !Array.isArray(rawRows)) report.invalidCollections++;
      const localRows = Array.isArray(rawRows) ? rawRows : [];
      const localByKey = new Map();
      const duplicateKeys = new Set();
      for (const record of localRows) {
        if (!record || typeof record !== 'object' || Array.isArray(record) || record.id == null || !String(record.id).trim() || String(record.id).trim() !== String(record.id)) {
          report.invalidLocal++;
          continue;
        }
        const key = type + ':' + String(record.id);
        if (localByKey.has(key)) {
          duplicateKeys.add(key);
          report.duplicateLocalIds++;
          continue;
        }
        localByKey.set(key, record);
      }
      const counts = { localOnly: 0, cloudOnly: 0, identical: 0, conflicts: 0, duplicateLocalIds: duplicateKeys.size, duplicateCloudRecords: 0, deletedInCloud: 0 };
      const keys = new Set([...localByKey.keys(), ...duplicateKeys, ...[...duplicateCloudKeys].filter(key => key.startsWith(type + ':')), ...[...remoteByKey.keys()].filter(key => key.startsWith(type + ':'))]);
      for (const key of keys) {
        const local = localByKey.get(key);
        const cloud = remoteByKey.get(key);
        if (duplicateKeys.has(key) || duplicateCloudKeys.has(key)) {
          if (duplicateCloudKeys.has(key)) counts.duplicateCloudRecords++;
          counts.conflicts++; report.conflicts++; continue;
        }
        if (!cloud) { counts.localOnly++; report.localOnly++; continue; }
        if (cloud.is_deleted) {
          if (local) { counts.conflicts++; report.conflicts++; }
          else { counts.deletedInCloud++; report.deletedInCloud++; }
          continue;
        }
        if (!local) { counts.cloudOnly++; report.cloudOnly++; continue; }
        if (stableJson(local) === stableJson(cloud.payload)) { counts.identical++; report.identical++; }
        else { counts.conflicts++; report.conflicts++; }
      }
      report.byType[type] = counts;
    }
    return report;
  }

  async function isBranchMember(companyId, branchId) {
    if (!companyId || !branchId) return false;
    const c = await getClient();
    const { data, error } = await c.rpc('camtech_is_branch_member', {
      p_company_id: companyId, p_branch_id: branchId
    });
    if (error) throw error;
    return data === true;
  }

  return Object.freeze({
    readConfig, configure, clearConfig, getClient, signUp, signIn, signOut,
    getSession, listCompanies, createCompany, listBranches, createBranch,
    assignMemberToBranch, listBusinessRecords, upsertBusinessRecord, previewBranchSync, isBranchMember
  });
})();
