'use strict';

/**
 * محرك الحفظ والمزامنة الثلاثي (الكمبيوتر + الموبايل أوفلاين + الجيميل/سحابة جوجل)
 * - تخزين محلي كبير السعة عبر IndexedDB مع نسخة احتياطية في localStorage
 * - تتبع التعديلات الأوفلاين (dirtyServer / dirtyCloud) ومزامنتها تلقائياً عند عودة الشبكة أو الإنترنت
 * - سجل نشاط المزامنة (Sync Log) + اسم مخصص للجهاز + فحص البصمة لتقليل استهلاك البيانات
 * - دمج ذكي آمن للسجلات عند حدوث تعديل متزامن من أكثر من جهاز
 */
window.SyncEngine = (function () {
  const IDB_NAME = 'SecuTechERP_Local';
  const IDB_VERSION = 1;
  const IDB_STORE = 'kv';
  const LS_DB_KEY = 'secutech_erp_db_v1';
  const LS_META_KEY = 'secutech_sync_meta_v1';
  const LS_LOG_KEY = 'secutech_sync_log_v1';

  let idbPromise = null;
  let syncInFlight = false;
  let autoTimer = null;
  let fileHandle = null;
  let deferredInstallPrompt = null;
  let memMeta = null;
  let databaseCryptoKey = null;
  let databaseCryptoSalt = null;
  let databaseVaultReady = false;
  const DB_VAULT_VERSION = 1;
  const DB_KDF_ITERATIONS = 310000;

  // Electron/Chromium may disable await requestVaultInput(). Use an in-app password dialog instead.
  function requestVaultInput(message) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.style.cssText = 'position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.72);';
      const panel = document.createElement('form');
      panel.style.cssText = 'width:min(440px,100%);padding:24px;border-radius:16px;background:#172334;color:#fff;border:1px solid #42536a;box-shadow:0 20px 60px rgba(0,0,0,.45);font-family:inherit;';
      const title = document.createElement('div');
      title.textContent = 'حماية قاعدة بيانات CamTech';
      title.style.cssText = 'font-size:20px;font-weight:800;margin-bottom:12px;';
      const description = document.createElement('div');
      description.textContent = message;
      description.style.cssText = 'font-size:14px;line-height:1.8;margin-bottom:16px;color:#d7e1ee;';
      const input = document.createElement('input');
      input.type = 'password';
      input.autocomplete = 'new-password';
      input.style.cssText = 'box-sizing:border-box;width:100%;padding:13px;border-radius:9px;border:1px solid #60738c;background:#0e1622;color:#fff;font-size:16px;margin-bottom:18px;';
      input.setAttribute('aria-label', 'كلمة المرور الرئيسية');
      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;gap:10px;justify-content:flex-start;';
      const submit = document.createElement('button');
      submit.type = 'submit';
      submit.textContent = 'متابعة';
      submit.style.cssText = 'padding:11px 22px;border:0;border-radius:9px;background:#16865b;color:#fff;font-weight:800;cursor:pointer;';
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.textContent = 'إلغاء';
      cancel.style.cssText = 'padding:11px 22px;border:1px solid #60738c;border-radius:9px;background:transparent;color:#fff;cursor:pointer;';
      actions.append(submit, cancel);
      panel.append(title, description, input, actions);
      overlay.appendChild(panel);
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        overlay.remove();
        resolve(value);
      };
      panel.addEventListener('submit', (event) => {
        event.preventDefault();
        finish(input.value);
      });
      cancel.addEventListener('click', () => finish(null));
      overlay.addEventListener('click', (event) => {
        if (event.target === overlay) finish(null);
      });
      document.addEventListener('keydown', function onKey(event) {
        if (event.key === 'Escape' && !settled) {
          document.removeEventListener('keydown', onKey);
          finish(null);
        }
      });
      document.body.appendChild(overlay);
      input.focus();
    });
  }

  function isLocalServerHost() {
    if (typeof location === 'undefined') return false;
    if (typeof window !== 'undefined' && (window.Capacitor || location.protocol === 'capacitor:' || location.protocol === 'file:')) return false;
    if (location.protocol === 'https:') return false;
    const h = String(location.hostname || '').toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return true;
    return /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
  }

  function detectDeviceLabel() {
    const ua = navigator.userAgent || '';
    if (/Android/i.test(ua)) return 'موبايل أندرويد';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'آيفون / آيباد';
    if (/Windows/i.test(ua)) return 'كمبيوتر ويندوز';
    return 'متصفح';
  }

  function defaultMeta() {
    return {
      deviceId: 'DEV-' + Math.random().toString(36).slice(2, 10).toUpperCase(),
      deviceLabel: detectDeviceLabel(),
      dirtyServer: false,
      dirtyCloud: false,
      lastLocalSaveAt: '',
      lastServerSyncAt: '',
      lastCloudSyncAt: '',
      lastCloudStatus: '',
      lastKnownServerRev: 0,
      lastKnownCloudRev: 0,
      lastSyncedHash: '',
      cloudUrl: '',
      cloudKey: '',
      autoCloudSync: true
    };
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getMeta() {
    try {
      const raw = localStorage.getItem(LS_META_KEY);
      if (raw) {
        memMeta = Object.assign(defaultMeta(), JSON.parse(raw));
        return { ...memMeta };
      }
    } catch (_) {}
    if (!memMeta) {
      memMeta = defaultMeta();
      try {
        localStorage.setItem(LS_META_KEY, JSON.stringify(memMeta));
      } catch (_) {}
      idbSet('sync_meta', memMeta).catch(() => {});
    }
    return { ...memMeta };
  }

  function saveMeta(patch) {
    const next = Object.assign(getMeta(), patch || {});
    memMeta = next;
    try {
      localStorage.setItem(LS_META_KEY, JSON.stringify(next));
    } catch (_) {}
    idbSet('sync_meta', next).catch(() => {});
    return next;
  }

  function getSyncLog() {
    try {
      const raw = localStorage.getItem(LS_LOG_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return [];
  }

  function addSyncLog(target, action, detail, status = 'ok') {
    const meta = getMeta();
    const logs = getSyncLog();
    logs.unshift({
      at: new Date().toISOString(),
      device: meta.deviceLabel,
      target,
      action,
      detail,
      status
    });
    try {
      localStorage.setItem(LS_LOG_KEY, JSON.stringify(logs.slice(0, 15)));
    } catch (_) {}
  }

  function computeQuickHash(dbObj) {
    if (!dbObj || typeof dbObj !== 'object') return '';
    const clone = { ...dbObj };
    delete clone._savedAt;
    delete clone._updatedAt;
    delete clone._rev;
    delete clone._lastDevice;
    const str = JSON.stringify(clone);
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  function openIdb() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('No IndexedDB'));
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IDB open failed'));
    });
    return idbPromise;
  }

  async function idbGet(key) {
    try {
      const db = await openIdb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result === undefined ? null : req.result);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return null;
    }
  }

  async function idbSet(key, value) {
    try {
      const db = await openIdb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const req = store.put(value, key);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return false;
    }
  }

  function bytesToBase64(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function base64ToBytes(value) {
    const binary = atob(String(value || ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  async function deriveDatabaseKey(passphrase, salt) {
    if (!window.crypto || !window.crypto.subtle) throw new Error('WebCrypto غير متاح؛ يلزم HTTPS أو تطبيق Android آمن.');
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: DB_KDF_ITERATIONS, hash: 'SHA-256' },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  const VAULT_DEVICE_KEY_IDB = 'camtech_vault_device_key_v1';

  async function loadCachedVaultKey(expectedSalt) {
    try {
      const record = await idbGet(VAULT_DEVICE_KEY_IDB);
      if (!record || record.version !== DB_VAULT_VERSION || !record.key || !record.salt) return null;
      if (expectedSalt && record.salt !== bytesToBase64(expectedSalt)) return null;
      if (!expectedSalt) databaseCryptoSalt = base64ToBytes(record.salt);
      return record.key;
    } catch (_) {
      return null;
    }
  }

  async function cacheVaultKey() {
    if (!databaseCryptoKey || !databaseCryptoSalt) return false;
    // CryptoKey is stored as a non-extractable IndexedDB key; no plaintext passphrase is persisted.
    return idbSet(VAULT_DEVICE_KEY_IDB, {
      version: DB_VAULT_VERSION,
      salt: bytesToBase64(databaseCryptoSalt),
      key: databaseCryptoKey,
      savedAt: new Date().toISOString()
    });
  }

  async function encryptDatabase(dbObj) {
    if (!databaseCryptoKey || !databaseCryptoSalt) throw new Error('خزنة قاعدة البيانات غير مفتوحة.');
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plaintext = new TextEncoder().encode(JSON.stringify(dbObj));
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, databaseCryptoKey, plaintext);
    return {
      __camtechEncrypted: true,
      version: DB_VAULT_VERSION,
      algorithm: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA-256',
      iterations: DB_KDF_ITERATIONS,
      salt: bytesToBase64(databaseCryptoSalt),
      iv: bytesToBase64(iv),
      data: bytesToBase64(new Uint8Array(ciphertext)),
      savedAt: new Date().toISOString()
    };
  }

  async function decryptDatabase(envelope, keyOverride) {
    if (!envelope || envelope.__camtechEncrypted !== true || envelope.version !== DB_VAULT_VERSION || envelope.algorithm !== 'AES-256-GCM') {
      throw new Error('صيغة قاعدة البيانات المشفرة غير مدعومة.');
    }
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(envelope.iv) },
      keyOverride || databaseCryptoKey,
      base64ToBytes(envelope.data)
    );
    return JSON.parse(new TextDecoder().decode(plaintext));
  }

  function isEncryptedEnvelope(value) {
    return Boolean(value && typeof value === 'object' && value.__camtechEncrypted === true);
  }

  async function encryptBackupEnvelope(dbObj) {
    await unlockOrInitializeDatabaseVault();
    if (!dbObj || typeof dbObj !== 'object' || Array.isArray(dbObj)) throw new Error('بيانات النسخة الاحتياطية غير صالحة.');
    const envelope = await encryptDatabase(dbObj);
    envelope.purpose = 'camtech-backup';
    return envelope;
  }

  async function decryptBackupEnvelope(envelope) {
    if (!isEncryptedEnvelope(envelope)) throw new Error('الملف ليس نسخة CamTech مشفرة معتمدة.');
    if (envelope.purpose && envelope.purpose !== 'camtech-backup') throw new Error('نوع الملف المشفر غير مخصص للنسخ الاحتياطي.');
    if (envelope.iterations !== DB_KDF_ITERATIONS) throw new Error('إعدادات اشتقاق مفتاح النسخة غير مدعومة.');
    const backupSalt = base64ToBytes(envelope.salt);
    if (backupSalt.length !== 16) throw new Error('ملح تشفير النسخة غير صالح.');
    let backupKey = databaseCryptoKey;
    const sameSalt = databaseCryptoSalt && databaseCryptoSalt.length === backupSalt.length && databaseCryptoSalt.every((v, i) => v === backupSalt[i]);
    if (!sameSalt) {
      const passphrase = await requestVaultInput('أدخل كلمة المرور الرئيسية التي استُخدمت عند إنشاء هذه النسخة الاحتياطية:');
      if (passphrase === null) throw new Error('تم إلغاء استعادة النسخة.');
      if (passphrase.length < 12) throw new Error('كلمة المرور المدخلة غير صحيحة أو قصيرة.');
      backupKey = await deriveDatabaseKey(passphrase, backupSalt);
    }
    try { return await decryptDatabase(envelope, backupKey); }
    catch (_) { throw new Error('تعذر فك تشفير النسخة: كلمة المرور غير صحيحة أو الملف تالف. لم يتم استيراد أي بيانات.'); }
  }

  async function encryptCloudEnvelope(dbObj) {
    if (!dbObj || typeof dbObj !== 'object' || Array.isArray(dbObj)) throw new Error('بيانات المزامنة غير صالحة.');
    const envelope = await encryptBackupEnvelope(dbObj);
    envelope.purpose = 'camtech-cloud-sync';
    // حقول تنسيق فقط لتفادي كسر آلية إصدارات Apps Script؛ محتوى قاعدة البيانات يظل داخل ciphertext.
    envelope._rev = Number(dbObj._rev) || 0;
    envelope._updatedAt = dbObj._updatedAt || dbObj._savedAt || new Date().toISOString();
    return envelope;
  }

  async function decryptCloudEnvelope(envelope) {
    if (!isEncryptedEnvelope(envelope) || envelope.purpose !== 'camtech-cloud-sync') {
      throw new Error('الخادم أعاد بيانات غير مشفرة أو بصيغة مزامنة غير معتمدة؛ تم إيقاف الاستيراد لحماية البيانات.');
    }
    if (envelope.iterations !== DB_KDF_ITERATIONS) throw new Error('إعدادات اشتقاق مفتاح المزامنة غير مدعومة.');
    const salt = base64ToBytes(envelope.salt);
    if (salt.length !== 16) throw new Error('ملح تشفير المزامنة غير صالح.');
    let key = databaseCryptoKey;
    const sameSalt = databaseCryptoSalt && databaseCryptoSalt.length === salt.length && databaseCryptoSalt.every((v, i) => v === salt[i]);
    if (!sameSalt) {
      const passphrase = await requestVaultInput('أدخل كلمة المرور الرئيسية المستخدمة على الجهاز الذي رفع النسخة السحابية:');
      if (passphrase === null) throw new Error('تم إلغاء المزامنة.');
      if (passphrase.length < 12) throw new Error('كلمة المرور المدخلة غير صحيحة أو قصيرة.');
      key = await deriveDatabaseKey(passphrase, salt);
    }
    try { return await decryptDatabase(envelope, key); }
    catch (_) { throw new Error('تعذر فك تشفير بيانات السحابة: كلمة المرور غير صحيحة أو البيانات تالفة.'); }
  }

  async function readStoredValues() {
    const idbValue = await idbGet('db');
    let lsValue = null;
    try {
      const raw = localStorage.getItem(LS_DB_KEY);
      if (raw) lsValue = JSON.parse(raw);
    } catch (_) {}
    return { idbValue, lsValue };
  }

  async function unlockOrInitializeDatabaseVault() {
    if (databaseVaultReady) return true;
    if (!window.crypto || !window.crypto.subtle || typeof btoa !== 'function' || typeof atob !== 'function') {
      throw new Error('التشفير غير متاح في هذه البيئة. افتح CamTech عبر HTTPS أو تطبيق Android.');
    }
    const { idbValue, lsValue } = await readStoredValues();
    const encrypted = isEncryptedEnvelope(idbValue) ? idbValue : (isEncryptedEnvelope(lsValue) ? lsValue : null);
    if (encrypted) {
      if (encrypted.iterations !== DB_KDF_ITERATIONS) throw new Error('إعدادات اشتقاق المفتاح داخل النسخة المشفرة غير صالحة.');
      databaseCryptoSalt = base64ToBytes(encrypted.salt);
      if (databaseCryptoSalt.length !== 16) throw new Error('ملح التشفير غير صالح؛ أوقفنا الفتح لحماية البيانات.');

      // Reuse a non-extractable device-local CryptoKey when this device was previously trusted.
      databaseCryptoKey = await loadCachedVaultKey(databaseCryptoSalt);
      if (databaseCryptoKey) {
        try {
          await decryptDatabase(encrypted);
          databaseVaultReady = true;
          return true;
        } catch (_) {
          databaseCryptoKey = null;
          await idbSet(VAULT_DEVICE_KEY_IDB, null);
        }
      }

      const passphrase = await requestVaultInput('قاعدة بيانات CamTech مشفرة. أدخل كلمة المرور الرئيسية لفتحها:');
      if (passphrase === null) throw new Error('تم إلغاء فتح قاعدة البيانات.');
      if (passphrase.length < 12) throw new Error('كلمة المرور الرئيسية يجب ألا تقل عن 12 حرفاً.');
      databaseCryptoKey = await deriveDatabaseKey(passphrase, databaseCryptoSalt);
      try { await decryptDatabase(encrypted); }
      catch (_) { databaseCryptoKey = null; throw new Error('كلمة المرور غير صحيحة أو أن النسخة المشفرة تالفة. لم يتم تعديل البيانات.'); }
    } else {
      // If the first-run setup completed but the initial database was not written yet,
      // reuse its device-local key instead of asking the owner to repeat setup.
      databaseCryptoKey = await loadCachedVaultKey(null);
      if (databaseCryptoKey) {
        databaseVaultReady = true;
        return true;
      }

      let legacy = idbValue || lsValue;
      if (idbValue && lsValue && !isEncryptedEnvelope(idbValue) && !isEncryptedEnvelope(lsValue)) {
        const idbTime = Date.parse(idbValue._updatedAt || idbValue._savedAt || '') || 0;
        const lsTime = Date.parse(lsValue._updatedAt || lsValue._savedAt || '') || 0;
        legacy = lsTime > idbTime ? lsValue : idbValue;
      }
      const passphrase = await requestVaultInput('إعداد تشفير قاعدة بيانات CamTech لأول مرة. أنشئ كلمة مرور رئيسية قوية (12 حرفاً على الأقل). احفظها خارج الجهاز؛ فقدانها يمنع استعادة البيانات.');
      if (passphrase === null) throw new Error('تم إلغاء إعداد تشفير قاعدة البيانات.');
      if (passphrase.length < 12) throw new Error('كلمة المرور الرئيسية يجب ألا تقل عن 12 حرفاً.');
      const confirmation = await requestVaultInput('أعد إدخال كلمة المرور الرئيسية للتأكيد:');
      if (confirmation !== passphrase) throw new Error('كلمتا المرور غير متطابقتين. لم يتم ترحيل البيانات.');
      databaseCryptoSalt = crypto.getRandomValues(new Uint8Array(16));
      databaseCryptoKey = await deriveDatabaseKey(passphrase, databaseCryptoSalt);
      if (legacy && !isEncryptedEnvelope(legacy)) {
        const envelope = await encryptDatabase(legacy);
        // Write encrypted copy first; only remove plaintext after both persistent stores accept it.
        const idbOk = await idbSet('db', envelope);
        let lsOk = false;
        try { localStorage.setItem(LS_DB_KEY, JSON.stringify(envelope)); lsOk = true; } catch (_) {}
        if (!idbOk && !lsOk) throw new Error('تعذر حفظ النسخة المشفرة؛ تم الاحتفاظ بالبيانات القديمة دون حذفها.');
      }
    }
    databaseVaultReady = true;
    await cacheVaultKey();
    return true;
  }

  async function loadLocalDb() {
    await unlockOrInitializeDatabaseVault();
    const { idbValue, lsValue } = await readStoredValues();
    const idbEncrypted = isEncryptedEnvelope(idbValue);
    const lsEncrypted = isEncryptedEnvelope(lsValue);
    // If migration was interrupted and one store still has plaintext, prefer the encrypted copy.
    const fromIdb = idbEncrypted ? await decryptDatabase(idbValue) : (lsEncrypted ? null : idbValue);
    const fromLs = lsEncrypted ? await decryptDatabase(lsValue) : (idbEncrypted ? null : lsValue);
    if (fromIdb && fromLs) {
      const tIdb = Date.parse(fromIdb._updatedAt || fromIdb._savedAt || '') || 0;
      const tLs = Date.parse(fromLs._updatedAt || fromLs._savedAt || '') || 0;
      return tLs > tIdb ? fromLs : fromIdb;
    }
    return fromIdb || fromLs || null;
  }

  async function saveLocalDb(dbObj, markDirty = true) {
    if (!dbObj || typeof dbObj !== 'object') return;
    await unlockOrInitializeDatabaseVault();
    const meta = getMeta();
    const nowIso = new Date().toISOString();
    if (markDirty) {
      dbObj._updatedAt = nowIso;
      dbObj._rev = (Number(dbObj._rev) || 0) + 1;
      dbObj._lastDevice = meta.deviceLabel + ' (' + meta.deviceId.slice(-4) + ')';
    }

    const encryptedEnvelope = await encryptDatabase(dbObj);
    let localStorageSaved = false;
    try {
      localStorage.setItem(LS_DB_KEY, JSON.stringify(encryptedEnvelope));
      localStorageSaved = true;
    } catch (_) {}
    const indexedDbSaved = await idbSet('db', encryptedEnvelope);
    if (!localStorageSaved && !indexedDbSaved) throw new Error('فشل حفظ قاعدة البيانات المشفرة في التخزين المحلي.');

    if (markDirty) {
      saveMeta({
        lastLocalSaveAt: nowIso,
        dirtyServer: isLocalServerHost(),
        dirtyCloud: true
      });
    }

    if (fileHandle) {
      writeToLinkedFile(dbObj).catch(() => {});
    }
  }

  async function writeToLinkedFile(dbObj) {
    if (!fileHandle) return false;
    const perm = await fileHandle.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted') return false;
    const writable = await fileHandle.createWritable();
    const backupEnvelope = await encryptBackupEnvelope(dbObj);
    await writable.write(JSON.stringify(backupEnvelope, null, 2));
    await writable.close();
    return true;
  }

  async function linkLocalBackupFile() {
    if (typeof window.showSaveFilePicker !== 'function') {
      if (typeof showToast === 'function') {
        showToast('متصفحك لا يدعم الربط المباشر بالمجلد — استخدم زر تصدير JSON أو السيرفر المحلي', 'warning');
      }
      return false;
    }
    try {
      fileHandle = await window.showSaveFilePicker({
        suggestedName: 'secutech_erp_pc_backup.json',
        types: [{ description: 'JSON Database', accept: { 'application/json': ['.json'] } }]
      });
      if (window.APP && window.APP.db) {
        await writeToLinkedFile(window.APP.db);
      }
      addSyncLog('ملف محلي', 'ربط ملف', 'تم ربط ملف النسخ التلقائي على الكمبيوتر');
      if (typeof showToast === 'function') {
        showToast('تم ربط ملف النسخ الاحتياطي المباشر على الكمبيوتر بنجاح', 'success');
      }
      updateSyncBadges();
      return true;
    } catch (err) {
      if (err && err.name !== 'AbortError' && typeof showToast === 'function') {
        showToast('تعذر ربط الملف: ' + err.message, 'error');
      }
      return false;
    }
  }

  function mergeByKey(localArr, remoteArr, keyField) {
    const map = new Map();
    const order = [];
    for (const item of (Array.isArray(remoteArr) ? remoteArr : [])) {
      const k = item && item[keyField];
      if (!k) continue;
      map.set(k, item);
      order.push(k);
    }
    for (const item of (Array.isArray(localArr) ? localArr : [])) {
      const k = item && item[keyField];
      if (!k) continue;
      if (!map.has(k)) order.push(k);
      map.set(k, item);
    }
    return order.map(k => map.get(k));
  }

  function trackDelete(dbObj, col, id) {
    if (!dbObj || !col || !id) return;
    if (!dbObj._deleted || typeof dbObj._deleted !== 'object') dbObj._deleted = {};
    if (!dbObj._deleted[col] || typeof dbObj._deleted[col] !== 'object') dbObj._deleted[col] = {};
    dbObj._deleted[col][id] = new Date().toISOString();
  }

  function mergeDatabases(localDb, remoteDb) {
    if (!localDb) return remoteDb;
    if (!remoteDb) return localDb;

    const localTime = Date.parse(localDb._updatedAt || localDb._savedAt || '') || 0;
    const remoteTime = Date.parse(remoteDb._updatedAt || remoteDb._savedAt || '') || 0;
    const newer = localTime >= remoteTime ? localDb : remoteDb;
    const older = localTime >= remoteTime ? remoteDb : localDb;

    const merged = JSON.parse(JSON.stringify(newer));

    const mergedDeleted = {};
    const allDelCols = new Set([
      ...Object.keys((newer && newer._deleted) || {}),
      ...Object.keys((older && older._deleted) || {})
    ]);
    for (const col of allDelCols) {
      mergedDeleted[col] = Object.assign({}, (older._deleted && older._deleted[col]) || {}, (newer._deleted && newer._deleted[col]) || {});
    }
    if (Object.keys(mergedDeleted).length) merged._deleted = mergedDeleted;

    const idCollections = [
      'users', 'items', 'bundles', 'customers', 'suppliers', 'technicians',
      'accounts', 'invoices', 'quotations', 'projects', 'maintenanceTickets',
      'amcContracts', 'purchases', 'expenses', 'treasuryTx'
    ];
    for (const col of idCollections) {
      const delSet = new Set(Object.keys((mergedDeleted && mergedDeleted[col]) || {}));
      merged[col] = mergeByKey(newer[col], older[col], 'id').filter(row => row && !delSet.has(row.id));
    }
    merged.serialRegistry = mergeByKey(newer.serialRegistry, older.serialRegistry, 'serial');

    const catSet = new Set([...(newer.categories || []), ...(older.categories || [])]);
    merged.categories = Array.from(catSet);

    const deduplicateNumbers = (arr, field) => {
      const seen = new Set();
      for (const row of (Array.isArray(arr) ? arr : [])) {
        if (!row || !row[field]) continue;
        let val = String(row[field]);
        if (seen.has(val)) {
          let idx = 2;
          while (seen.has(`${val}-${idx}`)) idx++;
          row[field] = `${val}-${idx}`;
        }
        seen.add(String(row[field]));
      }
    };
    deduplicateNumbers(merged.invoices, 'number');
    deduplicateNumbers(merged.quotations, 'number');
    deduplicateNumbers(merged.projects, 'code');
    deduplicateNumbers(merged.maintenanceTickets, 'ticketNo');

    merged._updatedAt = new Date().toISOString();
    merged._rev = Math.max(Number(localDb._rev) || 0, Number(remoteDb._rev) || 0) + 1;
    merged._lastDevice = 'دمج تلقائي (' + getMeta().deviceLabel + ')';
    return merged;
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function checkServerHealth() {
    try {
      const res = await fetchWithTimeout('/api/health', { cache: 'no-store' }, 3500);
      if (!res.ok) return null;
      const json = await res.json();
      if (window.APP) window.APP.serverOnline = Boolean(json && json.ok);
      return json;
    } catch (_) {
      if (window.APP) window.APP.serverOnline = false;
      return null;
    }
  }

  async function pullServerSyncConfig() {
    try {
      const res = await fetchWithTimeout('/api/sync-config', { cache: 'no-store' }, 4000);
      if (!res.ok) return null;
      const json = await res.json();
      if (json && json.config) {
        saveMeta({
          cloudUrl: json.config.cloudUrl || '',
          cloudKey: json.config.cloudKey !== undefined ? json.config.cloudKey : getMeta().cloudKey,
          autoCloudSync: json.config.autoCloudSync !== false,
          lastCloudSyncAt: json.config.lastCloudSyncAt || getMeta().lastCloudSyncAt,
          lastCloudStatus: json.config.lastCloudStatus || getMeta().lastCloudStatus
        });
        return json.config;
      }
    } catch (_) {}
    return null;
  }

  async function pushToLocalServer(dbObj) {
    const res = await fetchWithTimeout('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: dbObj })
    }, 10000);
    if (!res.ok) throw new Error('فشل الحفظ على السيرفر المحلي');
    const json = await res.json();
    if (window.APP) window.APP.serverOnline = true;
    saveMeta({
      dirtyServer: false,
      lastServerSyncAt: json.savedAt || new Date().toISOString(),
      lastKnownServerRev: Number(json.rev || (dbObj && dbObj._rev)) || 0
    });
    return json;
  }

  async function directBrowserCloudPull(cloudUrl, cloudKey) {
    // إرسال المفتاح في جسم POST بدلاً من query string حتى لا يظهر في سجلات الروابط.
    const res = await fetchWithTimeout(cloudUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'pull', key: cloudKey || '' }),
      cache: 'no-store'
    }, 18000);
    if (!res.ok) throw new Error(`خطأ من سحابة جوجل (${res.status})`);
    const json = await res.json();
    if (!json || json.ok === false) throw new Error((json && json.error) || 'تعذر القراءة من سحابة جوجل');
    saveMeta({ lastKnownCloudRev: Number(json.rev) || 0 });
    if (!json.data) return null;
    return await decryptCloudEnvelope(json.data);
  }

  async function directBrowserCloudPush(cloudUrl, cloudKey, dbObj) {
    if (!dbObj || typeof dbObj !== 'object') throw new Error('لا توجد قاعدة بيانات محلية صالحة للرفع');
    const expectedRev = Number(getMeta().lastKnownCloudRev) || 0;
    const encryptedData = await encryptCloudEnvelope(dbObj);
    const res = await fetchWithTimeout(cloudUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'push',
        key: cloudKey || '',
        expectedRev,
        updatedAt: encryptedData._updatedAt,
        rev: encryptedData._rev,
        data: encryptedData
      })
    }, 20000);
    if (!res.ok) throw new Error(`خطأ أثناء الرفع لسحابة جوجل (${res.status})`);
    const json = await res.json();
    if (!json || json.ok === false) {
      if (json && json.conflict) {
        saveMeta({ lastKnownCloudRev: Number(json.currentRev) || 0, lastCloudStatus: 'تعارض إصدار: يلزم سحب النسخة الأحدث أولاً' });
        throw new Error('تم إيقاف الرفع لحماية البيانات: تغيرت النسخة السحابية من جهاز آخر. اسحب النسخة الأحدث ثم أعد المزامنة.');
      }
      throw new Error((json && json.error) || 'فشل الرفع لسحابة جوجل');
    }
    saveMeta({ lastKnownCloudRev: Number(json.rev) || Number(dbObj._rev) || 0 });
    return json;
  }

  async function testCloudConnection(urlInput, keyInput) {
    const meta = getMeta();
    const url = String(urlInput || meta.cloudUrl || '').trim();
    const key = String(keyInput !== undefined ? keyInput : meta.cloudKey || '').trim();
    if (!url) throw new Error('أدخل رابط Google Apps Script أولاً');
    const started = Date.now();
    await directBrowserCloudPull(url, key);
    const ms = Date.now() - started;
    addSyncLog('سحابة جوجل', 'اختبار اتصال', `الاتصال ناجح (${ms}ms)`);
    return { ok: true, latencyMs: ms };
  }

  function applyRemoteDatabase(remoteDb, sourceLabel) {
    window.APP.db = remoteDb;
    if (typeof normalizeDbStructure === 'function') normalizeDbStructure();
    saveLocalDb(window.APP.db, false);
    if (typeof refreshCurrentView === 'function') refreshCurrentView();
    if (typeof showToast === 'function') {
      showToast(`تم تحديث البيانات من ${sourceLabel}`, 'success');
    }
  }

  function showConflictModal(remoteDb, sourceLabel, onResolved) {
    if (typeof openModal !== 'function') {
      const merged = mergeDatabases(window.APP.db, remoteDb);
      window.APP.db = merged;
      saveLocalDb(merged, true);
      onResolved('merged', merged);
      return;
    }

    const localCount = (window.APP.db && window.APP.db.invoices ? window.APP.db.invoices.length : 0);
    const remoteCount = (remoteDb && remoteDb.invoices ? remoteDb.invoices.length : 0);
    const localTime = (window.APP.db && (window.APP.db._updatedAt || window.APP.db._savedAt) || '-').slice(0, 19).replace('T', ' ');
    const remoteTime = (remoteDb && (remoteDb._updatedAt || remoteDb._savedAt) || '-').slice(0, 19).replace('T', ' ');

    window._resolveSyncConflict = async (choice) => {
      closeModal();
      if (choice === 'merge') {
        const merged = mergeDatabases(window.APP.db, remoteDb);
        window.APP.db = merged;
        await saveLocalDb(merged, true);
        if (typeof refreshCurrentView === 'function') refreshCurrentView();
        addSyncLog(sourceLabel, 'دمج تعارض', 'تم دمج السجلات من الجهازين');
        await onResolved('merged', merged);
        showToast('تم دمج البيانات من الجهازين بأمان', 'success');
      } else if (choice === 'local') {
        addSyncLog(sourceLabel, 'حل تعارض', 'اعتماد نسخة هذا الجهاز');
        await onResolved('local', window.APP.db);
        showToast('تم اعتماد نسخة هذا الجهاز ورفعها', 'success');
      } else if (choice === 'remote') {
        addSyncLog(sourceLabel, 'حل تعارض', `اعتماد نسخة ${sourceLabel}`);
        applyRemoteDatabase(remoteDb, sourceLabel);
        await onResolved('remote', remoteDb);
      }
    };

    openModal('تعارض تعديلات بين جهازين', `
      <div class="text-sm mb-3">تم تعديل البيانات أوفلاين على هذا الجهاز وأيضاً على <strong>${escHtml(sourceLabel)}</strong> قبل المزامنة. اختر طريقة الحل المناسبة:</div>
      <div class="grid grid-2 gap-3 mb-4 text-xs">
        <div class="elevated p-3">
          <div class="font-bold mb-1">نسخة هذا الجهاز (${escHtml(getMeta().deviceLabel)})</div>
          <div>آخر تعديل: ${escHtml(localTime)}</div>
          <div>عدد الفواتير: ${localCount}</div>
        </div>
        <div class="elevated p-3">
          <div class="font-bold mb-1">نسخة ${escHtml(sourceLabel)}</div>
          <div>آخر تعديل: ${escHtml(remoteTime)}</div>
          <div>عدد الفواتير: ${remoteCount}</div>
        </div>
      </div>
      <div class="flex flex-col gap-2">
        <button class="btn btn-success" onclick="window._resolveSyncConflict('merge')">دمج ذكي للسجلات من الجهازين (موصى به)</button>
        <button class="btn btn-primary" onclick="window._resolveSyncConflict('local')">اعتماد نسخة هذا الجهاز</button>
        <button class="btn btn-ghost" onclick="window._resolveSyncConflict('remote')">اعتماد نسخة ${escHtml(sourceLabel)}</button>
      </div>
    `);
  }

  async function syncWithLocalServer(options = {}) {
    if (!isLocalServerHost()) return { ok: false, offline: true, hostedOnly: true };
    const silent = Boolean(options.silent);
    const health = await checkServerHealth();
    if (!health) return { ok: false, offline: true };

    await pullServerSyncConfig();

    const meta = getMeta();
    let serverDb = null;
    try {
      const res = await fetchWithTimeout('/api/data', { cache: 'no-store' }, 8000);
      if (res.ok) {
        const json = await res.json();
        serverDb = json.data || null;
      }
    } catch (_) {
      return { ok: false, offline: true };
    }

    const localDb = window.APP && window.APP.db;
    if (!localDb && serverDb) {
      applyRemoteDatabase(serverDb, 'سيرفر الكمبيوتر');
      saveMeta({ dirtyServer: false, lastServerSyncAt: new Date().toISOString() });
      addSyncLog('سيرفر الكمبيوتر', 'سحب', 'تم تحميل البيانات من الكمبيوتر');
      return { ok: true, action: 'pulled' };
    }
    if (localDb && !serverDb) {
      await pushToLocalServer(localDb);
      addSyncLog('سيرفر الكمبيوتر', 'رفع', 'تم حفظ نسخة البداية على الكمبيوتر');
      return { ok: true, action: 'pushed' };
    }
    if (!localDb || !serverDb) return { ok: true, action: 'noop' };

    const localTime = Date.parse(localDb._updatedAt || localDb._savedAt || '') || 0;
    const serverTime = Date.parse(serverDb._updatedAt || serverDb._savedAt || '') || 0;
    const localRev = Number(localDb._rev) || 0;
    const serverRev = Number(serverDb._rev) || 0;

    if (meta.dirtyServer) {
      const lastServerSync = Date.parse(meta.lastServerSyncAt || '') || 0;
      const revChanged = meta.lastKnownServerRev > 0
        ? (serverRev > 0 && serverRev !== meta.lastKnownServerRev)
        : (serverTime > lastServerSync + 1500 && serverTime !== localTime);
      const serverChangedSinceLastSync = revChanged && serverTime !== localTime;
      if (serverChangedSinceLastSync && !silent) {
        return new Promise((resolve) => {
          showConflictModal(serverDb, 'سيرفر الكمبيوتر', async (choice, chosenDb) => {
            if (choice === 'remote') {
              saveMeta({ dirtyServer: false, lastServerSyncAt: new Date().toISOString(), lastKnownServerRev: serverRev });
            } else {
              await pushToLocalServer(chosenDb);
            }
            resolve({ ok: true, action: choice });
          });
        });
      }
      if (serverChangedSinceLastSync && silent) {
        const merged = mergeDatabases(localDb, serverDb);
        window.APP.db = merged;
        await saveLocalDb(merged, true);
        await pushToLocalServer(merged);
        if (typeof refreshCurrentView === 'function') refreshCurrentView();
        addSyncLog('سيرفر الكمبيوتر', 'دمج تلقائي', 'تم دمج التعديلات مع الكمبيوتر');
        return { ok: true, action: 'merged' };
      }
      await pushToLocalServer(localDb);
      addSyncLog('سيرفر الكمبيوتر', 'رفع', 'تمت مزامنة التعديلات مع الكمبيوتر');
      if (!silent && typeof showToast === 'function') showToast('تمت مزامنة التعديلات الأوفلاين مع الكمبيوتر', 'success');
      return { ok: true, action: 'pushed' };
    }

    if (serverTime > localTime || (serverTime === localTime && serverRev > localRev)) {
      applyRemoteDatabase(serverDb, 'سيرفر الكمبيوتر');
      saveMeta({ dirtyServer: false, lastServerSyncAt: new Date().toISOString(), lastKnownServerRev: serverRev });
      addSyncLog('سيرفر الكمبيوتر', 'سحب', 'تم استلام أحدث نسخة من الكمبيوتر');
      return { ok: true, action: 'pulled' };
    }

    saveMeta({ lastServerSyncAt: new Date().toISOString(), lastKnownServerRev: serverRev || meta.lastKnownServerRev });
    return { ok: true, action: 'up_to_date' };
  }

  async function syncWithCloud(mode = 'sync', options = {}) {
    const silent = Boolean(options.silent);
    const meta = getMeta();

    if (!navigator.onLine) {
      if (!silent && typeof showToast === 'function') showToast('لا يوجد اتصال بالإنترنت حالياً — تم حفظ التغييرات للمزامنة عند عودة النت', 'warning');
      return { ok: false, offline: true };
    }

    const currentHash = window.APP && window.APP.db ? computeQuickHash(window.APP.db) : '';
    if (mode === 'sync' && meta.dirtyCloud && currentHash && currentHash === meta.lastSyncedHash) {
      saveMeta({ dirtyCloud: false });
    }

    if (window.APP && window.APP.serverOnline) {
      try {
        if (meta.dirtyServer && window.APP.db) {
          await pushToLocalServer(window.APP.db);
        }
        const res = await fetchWithTimeout('/api/cloud/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode })
        }, 25000);
        const json = await res.json();
        if (res.ok && json.success) {
          if (json.action === 'conflict' && json.remoteData) {
            if (silent) {
              const merged = mergeDatabases(window.APP.db, json.remoteData);
              window.APP.db = merged;
              await saveLocalDb(merged, true);
              await pushToLocalServer(merged);
              await fetchWithTimeout('/api/cloud/sync', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode: 'push' })
              }, 25000);
              if (typeof refreshCurrentView === 'function') refreshCurrentView();
              addSyncLog('سحابة جوجل', 'دمج تلقائي', 'تم دمج تعديلات السحابة والكمبيوتر');
            } else {
              return new Promise((resolve) => {
                showConflictModal(json.remoteData, 'سحابة جوجل (Gmail)', async (choice, chosenDb) => {
                  await pushToLocalServer(chosenDb);
                  if (choice !== 'remote') {
                    await fetchWithTimeout('/api/cloud/sync', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ mode: 'push' })
                    }, 25000);
                  }
                  saveMeta({ dirtyCloud: false, lastSyncedHash: computeQuickHash(chosenDb), lastCloudSyncAt: new Date().toISOString() });
                  resolve({ ok: true, action: choice });
                });
              });
            }
          } else if (json.action === 'pulled' && json.data) {
            applyRemoteDatabase(json.data, 'سحابة جوجل');
            addSyncLog('سحابة جوجل', 'سحب', 'تم التحديث من سحابة جوجل');
          } else if (json.action === 'pushed') {
            addSyncLog('سحابة جوجل', 'رفع', 'تم رفع التعديلات إلى جوجل');
          }

          const nowIso = new Date().toISOString();
          saveMeta({
            dirtyCloud: false,
            lastSyncedHash: window.APP && window.APP.db ? computeQuickHash(window.APP.db) : currentHash,
            lastCloudSyncAt: (json.syncConfig && json.syncConfig.lastCloudSyncAt) || nowIso,
            lastCloudStatus: (json.syncConfig && json.syncConfig.lastCloudStatus) || 'تمت المزامنة'
          });
          if (!silent && typeof showToast === 'function') {
            showToast(getMeta().lastCloudStatus || 'تمت المزامنة مع جوجل بنجاح', 'success');
          }
          return { ok: true, ...json };
        }
        addSyncLog('سحابة جوجل', 'خطأ', json.error || 'تعذر المزامنة السحابية', 'error');
        if (!silent && typeof showToast === 'function') {
          showToast(json.error || 'تعذر المزامنة السحابية', 'error');
        }
        return { ok: false, error: json.error };
      } catch (err) {
        addSyncLog('سحابة جوجل', 'خطأ', err.message, 'error');
        if (!silent && typeof showToast === 'function') showToast('تعذر المزامنة عبر السيرفر: ' + err.message, 'error');
      }
    }

    if (!meta.cloudUrl) {
      return { ok: false, unconfigured: true };
    }

    try {
      const localDb = window.APP && window.APP.db;
      if (mode === 'push') {
        await directBrowserCloudPush(meta.cloudUrl, meta.cloudKey, localDb);
        saveMeta({ dirtyCloud: false, lastSyncedHash: currentHash, lastCloudSyncAt: new Date().toISOString(), lastCloudStatus: 'تم الرفع من المتصفح/الموبايل' });
        addSyncLog('سحابة جوجل', 'رفع مباشر', 'تم الرفع من المتصفح/الموبايل');
        if (!silent && typeof showToast === 'function') showToast('تم رفع البيانات إلى سحابة جوجل بنجاح', 'success');
        return { ok: true, action: 'pushed' };
      }

      const remoteDb = await directBrowserCloudPull(meta.cloudUrl, meta.cloudKey);
      if (mode === 'pull') {
        if (!remoteDb) throw new Error('لا توجد بيانات محفوظة على سحابة جوجل بعد');
        applyRemoteDatabase(remoteDb, 'سحابة جوجل');
        saveMeta({ dirtyCloud: false, lastSyncedHash: computeQuickHash(remoteDb), lastCloudSyncAt: new Date().toISOString(), lastCloudStatus: 'تم الاسترجاع من جوجل' });
        addSyncLog('سحابة جوجل', 'سحب مباشر', 'تم استرجاع النسخة من جوجل');
        return { ok: true, action: 'pulled' };
      }

      if (!remoteDb && localDb) {
        await directBrowserCloudPush(meta.cloudUrl, meta.cloudKey, localDb);
        saveMeta({ dirtyCloud: false, lastSyncedHash: currentHash, lastCloudSyncAt: new Date().toISOString(), lastCloudStatus: 'تم الرفع الأولي لجوجل' });
        addSyncLog('سحابة جوجل', 'رفع أولي', 'تم إنشاء النسخة السحابية الأولى');
        return { ok: true, action: 'pushed' };
      }
      if (remoteDb && !localDb) {
        applyRemoteDatabase(remoteDb, 'سحابة جوجل');
        saveMeta({ dirtyCloud: false, lastSyncedHash: computeQuickHash(remoteDb), lastCloudSyncAt: new Date().toISOString(), lastCloudStatus: 'تم التنزيل من جوجل' });
        return { ok: true, action: 'pulled' };
      }
      if (!remoteDb && !localDb) return { ok: true, action: 'noop' };

      const localTime = Date.parse(localDb._updatedAt || localDb._savedAt || '') || 0;
      const remoteTime = Date.parse(remoteDb._updatedAt || remoteDb._savedAt || '') || 0;
      const lastCloudSync = Date.parse(meta.lastCloudSyncAt || '') || 0;

      if (meta.dirtyCloud && remoteTime > lastCloudSync + 1500 && remoteTime !== localTime) {
        if (silent) {
          const merged = mergeDatabases(localDb, remoteDb);
          window.APP.db = merged;
          await saveLocalDb(merged, true);
          await directBrowserCloudPush(meta.cloudUrl, meta.cloudKey, merged);
          if (typeof refreshCurrentView === 'function') refreshCurrentView();
          saveMeta({ dirtyCloud: false, lastSyncedHash: computeQuickHash(merged), lastCloudSyncAt: new Date().toISOString(), lastCloudStatus: 'تم دمج ومزامنة البيانات' });
          addSyncLog('سحابة جوجل', 'دمج مباشر', 'تم الدمج مع السحابة');
          return { ok: true, action: 'merged' };
        }
        return new Promise((resolve) => {
          showConflictModal(remoteDb, 'سحابة جوجل (Gmail)', async (choice, chosenDb) => {
            if (choice !== 'remote') {
              await directBrowserCloudPush(meta.cloudUrl, meta.cloudKey, chosenDb);
            }
            saveMeta({ dirtyCloud: false, lastSyncedHash: computeQuickHash(chosenDb), lastCloudSyncAt: new Date().toISOString(), lastCloudStatus: 'تمت المزامنة' });
            resolve({ ok: true, action: choice });
          });
        });
      }

      if (meta.dirtyCloud || localTime > remoteTime) {
        await directBrowserCloudPush(meta.cloudUrl, meta.cloudKey, localDb);
        saveMeta({ dirtyCloud: false, lastSyncedHash: currentHash, lastCloudSyncAt: new Date().toISOString(), lastCloudStatus: 'تم رفع التعديلات لجوجل' });
        addSyncLog('سحابة جوجل', 'رفع مباشر', 'تم رفع التعديلات لجوجل');
        if (!silent && typeof showToast === 'function') showToast('تمت مزامنة التعديلات مع جوجل', 'success');
        return { ok: true, action: 'pushed' };
      }

      if (remoteTime > localTime) {
        applyRemoteDatabase(remoteDb, 'سحابة جوجل');
        saveMeta({ dirtyCloud: false, lastSyncedHash: computeQuickHash(remoteDb), lastCloudSyncAt: new Date().toISOString(), lastCloudStatus: 'تم التحديث من سحابة جوجل' });
        addSyncLog('سحابة جوجل', 'سحب مباشر', 'تم تحديث الجهاز من جوجل');
        return { ok: true, action: 'pulled' };
      }

      saveMeta({ lastCloudSyncAt: new Date().toISOString(), lastCloudStatus: 'البيانات متطابقة' });
      if (!silent && typeof showToast === 'function') showToast('البيانات متطابقة ومزامنة بالفعل', 'info');
      return { ok: true, action: 'up_to_date' };
    } catch (err) {
      saveMeta({ lastCloudStatus: 'فشل: ' + err.message });
      addSyncLog('سحابة جوجل', 'خطأ', err.message, 'error');
      if (!silent && typeof showToast === 'function') showToast(err.message, 'error');
      return { ok: false, error: err.message };
    }
  }

  async function syncAll(options = {}) {
    if (syncInFlight) return { ok: false, busy: true };
    syncInFlight = true;
    updateSyncBadges();
    try {
      const serverRes = await syncWithLocalServer(options);
      const meta = getMeta();
      let cloudRes = { ok: false, unconfigured: true };
      if (navigator.onLine && (meta.cloudUrl || (window.APP && window.APP.serverOnline))) {
        if (meta.cloudUrl && (meta.autoCloudSync !== false || !options.silent)) {
          cloudRes = await syncWithCloud('sync', options);
        }
      }
      return { ok: true, serverRes, cloudRes };
    } finally {
      syncInFlight = false;
      updateSyncBadges();
    }
  }

  function updateSyncBadges() {
    const meta = getMeta();
    const online = navigator.onLine;
    const serverOnline = Boolean(window.APP && window.APP.serverOnline);

    const statusEl = document.getElementById('save-status-label');
    const localHost = isLocalServerHost();
    if (statusEl) {
      if (syncInFlight) {
        statusEl.className = 'text-xs text-amber';
        statusEl.textContent = '● جاري المزامنة...';
      } else if (!localHost) {
        if (meta.cloudUrl) {
          if (!online || meta.dirtyCloud) {
            statusEl.className = 'text-xs text-amber';
            statusEl.textContent = '● محفوظ على الجهاز (بانتظار النت)';
          } else {
            statusEl.className = 'text-xs text-green';
            statusEl.textContent = '● مزامن مع سحابة جوجل';
          }
        } else {
          statusEl.className = 'text-xs text-green';
          statusEl.textContent = online ? '● محفوظ على الجهاز' : '● محفوظ على الجهاز (أوفلاين)';
        }
      } else if (serverOnline && !meta.dirtyServer) {
        if (meta.cloudUrl) {
          if (!online || meta.dirtyCloud) {
            statusEl.className = 'text-xs text-amber';
            statusEl.textContent = '● محفوظ بالكمبيوتر (بانتظار النت)';
          } else {
            statusEl.className = 'text-xs text-green';
            statusEl.textContent = '● مزامن (كمبيوتر + جوجل)';
          }
        } else {
          statusEl.className = 'text-xs text-green';
          statusEl.textContent = '● محفوظ على الكمبيوتر';
        }
      } else if (meta.dirtyServer) {
        statusEl.className = 'text-xs text-amber';
        statusEl.textContent = '● محفوظ محلياً (بانتظار المزامنة)';
      } else {
        statusEl.className = 'text-xs text-amber';
        statusEl.textContent = online ? '● محفوظ محلياً (أونلاين)' : '● محفوظ محلياً (أوفلاين)';
      }
    }

    const netPill = document.getElementById('topbar-sync-pill');
    if (netPill) {
      const svg = typeof window.icon === 'function' ? window.icon('sync', 14) : '';
      const hasPending = (localHost && meta.dirtyServer) || (meta.cloudUrl && (meta.dirtyCloud || !online));
      const dotColor = hasPending ? '#F59E0B' : (online ? '#10B981' : '#38BDF8');
      const label = syncInFlight
        ? 'جاري المزامنة...'
        : (!localHost
            ? (online ? 'محفوظ • جاهز' : 'أوفلاين • محفوظ')
            : (online ? (serverOnline ? 'متصل • كمبيوتر' : 'أونلاين • محلي') : 'أوفلاين • محلي'));
      netPill.innerHTML = `${svg}<span style="width:7px;height:7px;border-radius:99px;background:${dotColor};display:inline-block;"></span><span class="topbar-action-label">${label}</span>`;
      netPill.className = 'btn btn-ghost btn-sm text-xs';
      netPill.title = 'اضغط لمزامنة البيانات الآن';
    }
  }

  async function shareBackupFile() {
    if (!window.APP || !window.APP.db) return;
    const backupEnvelope = await encryptBackupEnvelope(window.APP.db);
    const jsonText = JSON.stringify(backupEnvelope, null, 2);
    const fileName = `camtech_encrypted_backup_${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([jsonText], fileName, { type: 'application/json' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: 'نسخة احتياطية - SecuTech ERP',
          text: 'ملف قاعدة بيانات نظام إدارة الكمبيوتر والأنظمة الأمنية',
          files: [file]
        });
        return true;
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
      }
    }
    if (typeof exportDbJson === 'function') exportDbJson();
    if (typeof showToast === 'function') {
      showToast('تم تنزيل ملف النسخة الاحتياطية — يمكنك إرفاقه في تطبيق Gmail', 'info');
    }
    return true;
  }

  function getAppsScriptCode() {
    return `/**
 * كود المزامنة والنسخ الاحتياطي المجاني على حساب جوجل (Google Drive + Gmail)
 * لصق هذا الكود في: https://script.google.com
 */
const SYNC_KEY = "ضع_كلمة_سر_هنا";
const FOLDER_NAME = "SecuTech_ERP_Sync";
const FILE_NAME = "secutech_erp_db.json";

function getOrCreateFile_() {
  const folders = DriveApp.getFoldersByName(FOLDER_NAME);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(FOLDER_NAME);
  const files = folder.getFilesByName(FILE_NAME);
  if (files.hasNext()) return files.next();
  return folder.createFile(FILE_NAME, "", MimeType.PLAIN_TEXT);
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function checkKey_(key) {
  // Fail closed: لا تسمح بالوصول إذا تُرك مفتاح الخادم على القيمة الافتراضية.
  if (!SYNC_KEY || SYNC_KEY === "ضع_كلمة_سر_هنا") return false;
  return String(key || "") === String(SYNC_KEY);
}

function doGet(e) {
  // لا نسمح بقراءة قاعدة البيانات أو تمرير المفتاح في عنوان URL.
  return jsonOut_({ ok: false, error: "استخدم إصدار CamTech الحديث الذي يرسل طلب POST آمن الإعدادات." });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (!checkKey_(body.key)) return jsonOut_({ ok: false, error: "مفتاح المزامنة غير صحيح أو لم يتم ضبطه في إعدادات السكربت" });

    if (body.action === "pull") {
      const file = getOrCreateFile_();
      const raw = file.getBlob().getDataAsString("UTF-8");
      if (!raw) return jsonOut_({ ok: true, data: null });
      try {
        const parsed = JSON.parse(raw);
        return jsonOut_({
          ok: true,
          data: parsed,
          updatedAt: parsed._updatedAt || parsed._savedAt || "",
          rev: parsed._rev || 0
        });
      } catch (err) {
        return jsonOut_({ ok: false, error: "بيانات تالفة على Drive: " + err.message });
      }
    }

    if (body.action === "email" && body.data) {
      const email = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail();
      const blob = Utilities.newBlob(JSON.stringify(body.data, null, 2), "application/json", "secutech_backup_" + Utilities.formatDate(new Date(), "GMT+2", "yyyy-MM-dd_HH-mm") + ".json");
      MailApp.sendEmail(email, "نسخة احتياطية SecuTech ERP", "مرفق أحدث نسخة احتياطية لقاعدة بيانات البرنامج.", { attachments: [blob] });
      return jsonOut_({ ok: true, emailedTo: email });
    }

    if (!body.data || typeof body.data !== "object") {
      return jsonOut_({ ok: false, error: "لا توجد بيانات صالحة للحفظ" });
    }

    const file = getOrCreateFile_();
    const existingRaw = file.getBlob().getDataAsString("UTF-8");
    let existingRev = 0;
    if (existingRaw) {
      try {
        const existingData = JSON.parse(existingRaw);
        existingRev = Number(existingData && existingData._rev) || 0;
      } catch (err) {
        return jsonOut_({ ok: false, error: "النسخة الحالية على Drive غير صالحة؛ تم إيقاف الاستبدال لحماية البيانات." });
      }
    }
    if (Number(body.expectedRev) !== existingRev) {
      return jsonOut_({ ok: false, conflict: true, currentRev: existingRev, error: "تعارض في إصدار قاعدة البيانات. اسحب النسخة الأحدث قبل الرفع." });
    }
    if (existingRaw) {
      try {
        const previousPayload = JSON.parse(existingRaw);
        // لا تنشئ نسخاً تاريخية جديدة من محتوى قديم مكشوف؛ الأرشفة تقتصر على الأظرف المشفرة.
        if (previousPayload && previousPayload.__camtechEncrypted === true && previousPayload.purpose === "camtech-cloud-sync") {
        const parent = file.getParents().next();
        const bFolders = parent.getFoldersByName("Daily_Backups");
        const bFolder = bFolders.hasNext() ? bFolders.next() : parent.createFolder("Daily_Backups");
        const todayName = "backup_" + Utilities.formatDate(new Date(), "GMT+2", "yyyy-MM-dd") + ".json";
        if (!bFolder.getFilesByName(todayName).hasNext()) {
          bFolder.createFile(todayName, existingRaw, MimeType.PLAIN_TEXT);
          const allB = [];
          const it = bFolder.getFiles();
          while (it.hasNext()) allB.push(it.next());
          if (allB.length > 14) {
            allB.sort((a, b) => a.getName() < b.getName() ? -1 : 1);
            for (let i = 0; i < allB.length - 14; i++) allB[i].setTrashed(true);
          }
        }
        }
      } catch (_) {}
    }
    file.setContent(JSON.stringify(body.data));
    return jsonOut_({
      ok: true,
      savedAt: new Date().toISOString(),
      updatedAt: body.data._updatedAt || body.updatedAt || "",
      rev: body.data._rev || body.rev || 0,
      expectedRev: Number(body.expectedRev) || 0
    });
  } finally {
    lock.releaseLock();
  }
}`;
  }

  function startAutoSyncListeners() {
    window.addEventListener('online', () => {
      updateSyncBadges();
      syncAll({ silent: true });
    });
    window.addEventListener('offline', () => {
      updateSyncBadges();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        const meta = getMeta();
        if (meta.dirtyServer || (navigator.onLine && meta.cloudUrl)) {
          syncAll({ silent: true });
        }
      }
    });
    window.addEventListener('beforeunload', (e) => {
      const meta = getMeta();
      const localHost = isLocalServerHost();
      if (localHost && meta.dirtyServer && window.APP && window.APP.db && typeof navigator.sendBeacon === 'function') {
        try {
          const blob = new Blob([JSON.stringify({ data: window.APP.db })], { type: 'application/json' });
          navigator.sendBeacon('/api/save', blob);
        } catch (_) {}
      }
      if (!navigator.onLine && ((localHost && meta.dirtyServer) || (meta.cloudUrl && meta.dirtyCloud))) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      const btn = document.getElementById('pwa-install-btn');
      if (btn) btn.classList.remove('hidden');
    });

    if (autoTimer) clearInterval(autoTimer);
    autoTimer = setInterval(() => {
      const meta = getMeta();
      if (meta.dirtyServer || (navigator.onLine && meta.dirtyCloud && meta.cloudUrl && meta.autoCloudSync !== false)) {
        syncAll({ silent: true });
      }
    }, 45000);
  }

  async function triggerInstallPwa() {
    if (!deferredInstallPrompt) {
      if (typeof showToast === 'function') {
        const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
        showToast(
          isIos
            ? 'على آيفون/آيباد: اضغط زر المشاركة (⬆️) ثم اختر "إضافة إلى الشاشة الرئيسية"'
            : 'من قائمة المتصفح (⋮) اختر "تثبيت التطبيق" أو "إضافة للشاشة الرئيسية"',
          'info'
        );
      }
      return;
    }
    deferredInstallPrompt.prompt();
    const res = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (res && res.outcome === 'accepted' && typeof showToast === 'function') {
      showToast('تم تثبيت البرنامج كتطبيق على جهازك بنجاح', 'success');
    }
  }

  return {
    getMeta,
    saveMeta,
    getSyncLog,
    addSyncLog,
    loadLocalDb,
    saveLocalDb,
    unlockOrInitializeDatabaseVault,
    isDatabaseVaultReady: () => databaseVaultReady,
    encryptBackupEnvelope,
    decryptBackupEnvelope,
    encryptCloudEnvelope,
    decryptCloudEnvelope,
    isEncryptedBackup: isEncryptedEnvelope,
    trackDelete,
    syncWithLocalServer,
    syncWithCloud,
    syncAll,
    isLocalServerHost,
    testCloudConnection,
    checkServerHealth,
    pullServerSyncConfig,
    pushToLocalServer,
    linkLocalBackupFile,
    hasLinkedFile: () => Boolean(fileHandle),
    shareBackupFile,
    getAppsScriptCode,
    startAutoSyncListeners,
    updateSyncBadges,
    triggerInstallPwa,
    canInstallPwa: () => Boolean(deferredInstallPrompt)
  };
})();
