'use strict';

window.APP = {
  db: null,
  currentView: 'dashboard',
  openTabs: [],
  activeTabId: null,
  nextWorkspaceTabId: 1,
  workspaceTabStates: {},
  serverOnline: false,
  saveTimer: null,
  views: {},
  posCart: [],
  posState: {
    customerId: 'CUST-00',
    paymentMethod: 'نقدي',
    accountId: 'ACC-CASH',
    discount: 0,
    taxRate: 0,
    paid: '',
    notes: '',
    search: '',
    category: 'الكل',
    priceTier: 'sell'
  }
};

const NAV_ITEMS = [
  { group: 'نظرة عامة والمبيعات' },
  { id: 'dashboard', label: 'لوحة التحكم', iconKey: 'dashboard' },
  { id: 'pos', label: 'نقطة البيع والفواتير', iconKey: 'pos' },
  { id: 'invoices', label: 'سجل الفواتير والضمان', iconKey: 'invoices' },
  { group: 'المشاريع والتيار الخفيف' },
  { id: 'quotations', label: 'المقايسات وعروض الأسعار', iconKey: 'quotations' },
  { id: 'projects', label: 'مشاريع التركيبات والتشغيل', iconKey: 'projects' },
  { id: 'calculator', label: 'حاسبة الكاميرات والهاردات', iconKey: 'calculator' },
  { group: 'الصيانة والمخزن' },
  { id: 'maintenance', label: 'الصيانة وعقود الدعم (AMC)', iconKey: 'maintenance' },
  { id: 'inventory', label: 'المخزن والأصناف والباكدجات', iconKey: 'inventory' },
  { id: 'purchases', label: 'المشتريات والموردين', iconKey: 'purchases' },
  { group: 'العملاء والمالية' },
  { id: 'customers', label: 'العملاء والفنيين', iconKey: 'customers' },
  { id: 'finance', label: 'الخزينة والمصروفات والتقارير', iconKey: 'finance' },
  { id: 'settings', label: 'الإعدادات والنسخ الاحتياطي', iconKey: 'settings' },
  { group: 'إدارة النظام' },
  { id: 'users', label: 'المستخدمون والصلاحيات', iconKey: 'users' }
];

const VIEW_META = {
  dashboard: ['لوحة التحكم', 'مؤشرات الأداء والمبيعات والمشاريع والتنبيهات الفورية'],
  pos: ['نقطة البيع السريعة (POS)', 'بيع فوري بالباركود أو السيريال مع إصدار الضمان التلقائي'],
  invoices: ['سجل الفواتير وتتبع السيريال', 'مراجعة الفواتير، المرتجعات، والبحث بالسيريال نمبر والضمان'],
  quotations: ['المعاينات والمقايسات وعروض الأسعار', 'إنشاء عرض سعر توريد وتركيب وتحويله إلى مشروع بضغطة واحدة'],
  projects: ['مشاريع التركيبات والتيار الخفيف', 'متابعة مراحل التنفيذ، الفنيين، الدفعات، ومحاضر الاستلام'],
  calculator: ['حاسبة أنظمة المراقبة والتيار الخفيف', 'حساب مساحة الهارد ديسك، الباور سبلاي، وتقدير أطوال الكابلات'],
  maintenance: ['مركز الصيانة وعقود الدعم الفني', 'تذاكر صيانة الكمبيوتر والكاميرات وعقود الصيانة السنوية'],
  inventory: ['المخزن والأصناف والتجميعات', 'إدارة الكميات، الأسعار، النواقص، وتجميعات PC وباكدجات الكاميرات'],
  purchases: ['فواتير المشتريات والموردين', 'توريد بضاعة للمخزن، كشف حساب الموردين، وسندات الصرف'],
  customers: ['العملاء والفنيين والمهندسين', 'كشوف الحسابات، المديونيات، وحساب عمولات وعُهد الفنيين'],
  finance: ['الخزينة والمصروفات والتقارير المالية', 'حركة الخزائن، المصروفات التشغيلية، وتقرير الأرباح والخسائر'],
  settings: ['إعدادات النظام والنسخ الاحتياطي', 'بيانات الشركة، شروط الفواتير، والنسخ الاحتياطي'],
  users: ['المستخدمون والصلاحيات', 'إنشاء حسابات الموظفين وتحديد دور كل مستخدم وإدارة رموز الدخول']
};

const ROLE_ALLOWED_VIEWS = {
  admin: null,
  cashier: new Set(['dashboard', 'pos', 'invoices', 'quotations', 'customers', 'inventory', 'maintenance']),
  tech: new Set(['dashboard', 'projects', 'calculator', 'maintenance', 'inventory', 'quotations'])
};

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsArg(val) {
  return esc(JSON.stringify(val == null ? '' : val));
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function fmtMoney(v) {
  const cur = (APP.db && APP.db.settings && APP.db.settings.currency) || 'ج.م';
  return `${num(v).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${cur}`;
}

function fmtDate(d) {
  if (!d) return '-';
  return String(d).slice(0, 10);
}

function formatLocalYmd(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function todayYmd() {
  return formatLocalYmd(new Date());
}

function addDaysYmd(days, baseYmd = null) {
  const d = baseYmd ? new Date(`${String(baseYmd).slice(0, 10)}T12:00:00`) : new Date();
  d.setDate(d.getDate() + num(days));
  return formatLocalYmd(d);
}

function addMonthsYmd(ymdStr, months) {
  const d = ymdStr ? new Date(`${String(ymdStr).slice(0, 10)}T12:00:00`) : new Date();
  const origDay = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + num(months));
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(origDay, lastDay));
  return formatLocalYmd(d);
}

function nextDocNumber(list, field, prefix, startNum = 1, padLen = 0, useOfflineTag = false) {
  const devTag = (useOfflineTag && !APP.serverOnline && window.SyncEngine)
    ? (SyncEngine.getMeta().deviceId.slice(-2) + '-')
    : '';
  let maxN = startNum - 1;
  for (const row of (list || [])) {
    const val = String((row && row[field]) || '');
    const m = val.match(/(\d+)$/);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxN) maxN = n;
    }
  }
  const nextStr = padLen > 0 ? String(maxN + 1).padStart(padLen, '0') : String(maxN + 1);
  return `${prefix}${devTag}${nextStr}`;
}

function uid(prefix = 'ID') {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

function getActiveUser() {
  if (!APP.db) return { id: 'u_admin', name: 'المدير', role: 'admin' };
  const s = APP.db.settings || {};
  return (APP.db.users || []).find(x => x.id === s.activeUserId) || (APP.db.users || [])[0] || { id: 'u_missing', name: 'مستخدم غير معروف', role: 'none' };
}

function isAdmin() {
  return getActiveUser().role === 'admin';
}

function canAccess(viewId) {
  const role = getActiveUser().role;
  // Fail closed: unknown/malformed roles must never inherit administrator access.
  if (!Object.prototype.hasOwnProperty.call(ROLE_ALLOWED_VIEWS, role)) return false;
  const allowed = ROLE_ALLOWED_VIEWS[role];
  return allowed === null || allowed.has(viewId);
}

function requireAdmin(actionLabel = 'تنفيذ هذا الإجراء') {
  if (isAdmin()) return true;
  showToast(`لا تملك صلاحية ${actionLabel}.`, 'error');
  return false;
}

function showToast(message, type = 'info') {
  const stack = document.getElementById('toast-stack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = `toast-item ${type}`;
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 250);
  }, 3200);
}

function openModal(title, bodyHtml, footerHtml = '', size = '') {
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-box ${size === 'lg' ? 'modal-lg' : ''}">
      <div class="modal-header">
        <h3 class="font-black text-base">${esc(title)}</h3>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()" aria-label="إغلاق">${icon('close', 16)}</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    </div>
  `;
  root.classList.remove('hidden');
}

function closeModal() {
  // لا تسمح بإغلاق نافذة المصادقة أثناء بدء التشغيل قبل نجاح التحقق.
  if ((window._mandatoryPinSetup || typeof window._startupAuthResolve === 'function') && !window._allowStartupAuthClose) {
    if (typeof showToast === 'function') showToast('أدخل رمز PIN للمتابعة.', 'warning');
    return;
  }
  const root = document.getElementById('modal-root');
  root.classList.add('hidden');
  root.innerHTML = '';
}

window.openConfirmModal = function (title, message, onConfirm, danger = true) {
  window._pendingConfirmCb = onConfirm;
  openModal(title, `
    <div class="flex items-start gap-3 py-1">
      <div style="color:${danger ? '#ef4444' : '#38bdf8'};padding-top:2px;">${icon('alert', 24)}</div>
      <div class="text-sm" style="line-height:1.7;">${esc(message)}</div>
    </div>
  `, `
    <button class="btn btn-ghost" onclick="closeModal()">إلغاء</button>
    <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" onclick="const cb=window._pendingConfirmCb; closeModal(); if(cb) cb();">تأكيد</button>
  `);
};

window.openInputModal = function (title, label, defaultValue, onConfirm, inputType = 'number') {
  window._pendingInputCb = onConfirm;
  openModal(title, `
    <div>
      <label class="field-label">${esc(label)}</label>
      <input id="app-input-modal-val" type="${esc(inputType)}" value="${esc(defaultValue)}" onkeydown="if(event.key==='Enter'){ const v=this.value; const cb=window._pendingInputCb; closeModal(); if(cb) cb(v); }">
    </div>
  `, `
    <button class="btn btn-ghost" onclick="closeModal()">إلغاء</button>
    <button class="btn btn-success" onclick="const v=document.getElementById('app-input-modal-val').value; const cb=window._pendingInputCb; closeModal(); if(cb) cb(v);">تأكيد</button>
  `);
  setTimeout(() => {
    const inp = document.getElementById('app-input-modal-val');
    if (inp) { inp.focus(); inp.select(); }
  }, 40);
};

window.sendWhatsAppMessage = function (phone, message) {
  let clean = String(phone || '').replace(/[^\d+]/g, '');
  if (!clean || clean === '-') {
    showToast('لا يوجد رقم هاتف مسجل لهذا العميل', 'warn');
    return;
  }
  if (clean.startsWith('01') && clean.length === 11) clean = '2' + clean;
  else if (clean.startsWith('00')) clean = clean.slice(2);
  else if (clean.startsWith('+')) clean = clean.slice(1);
  const url = `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener');
};

function toggleSidebar(force) {
  const sb = document.getElementById('app-sidebar');
  const bd = document.getElementById('sidebar-backdrop');
  const open = typeof force === 'boolean' ? force : !sb.classList.contains('open');
  sb.classList.toggle('open', open);
  bd.classList.toggle('hidden', !open);
}

function updateThemeButtonIcon() {
  const btn = document.getElementById('theme-toggle-btn');
  if (!btn) return;
  const isDark = document.documentElement.classList.contains('dark');
  btn.innerHTML = isDark ? icon('sun', 16) : icon('moon', 16);
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('secutech_theme', isDark ? 'dark' : 'light');
  updateThemeButtonIcon();
}

function updateSaveIndicator(text, cls = 'text-green') {
  const el = document.getElementById('save-status-label');
  if (!el) return;
  el.className = `text-xs ${cls}`;
  el.textContent = text;
}

function saveDb(immediate = false) {
  if (!APP.db) return;
  updateSaveIndicator('● جاري الحفظ...', 'text-amber');
  const localSaveDone = window.SyncEngine
    ? SyncEngine.saveLocalDb(APP.db, true)
    : Promise.resolve(localStorage.setItem('secutech_erp_db_v1', JSON.stringify(APP.db)));

  clearTimeout(APP.saveTimer);
  clearTimeout(APP.cloudSyncTimer);

  const runSave = async () => {
    try {
      await localSaveDone;
    } catch (_) {}

    if (!window.SyncEngine || SyncEngine.isLocalServerHost()) {
      try {
        if (typeof queueGmailAutoBackup === 'function') queueGmailAutoBackup();
  if (window.SyncEngine) {
          await SyncEngine.pushToLocalServer(APP.db);
        } else {
          const res = await fetch('/api/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: APP.db })
          });
          if (res.ok) APP.serverOnline = true;
        }
      } catch (_) {
        APP.serverOnline = false;
      }
    }

    if (window.SyncEngine) {
      SyncEngine.updateSyncBadges();
      const meta = SyncEngine.getMeta();
      if (navigator.onLine && meta.cloudUrl && meta.autoCloudSync !== false) {
        APP.cloudSyncTimer = setTimeout(() => {
          SyncEngine.syncAll({ silent: true }).then(() => SyncEngine.updateSyncBadges());
        }, 4000);
      }
    } else {
      updateSaveIndicator(APP.serverOnline ? '● محفوظ على السيرفر' : '● محفوظ محلياً (أوفلاين)', APP.serverOnline ? 'text-green' : 'text-amber');
    }
  };

  if (immediate) runSave();
  else APP.saveTimer = setTimeout(runSave, 350);
}

async function initApp() {
  if (window.SyncEngine) {
    try {
      await SyncEngine.unlockOrInitializeDatabaseVault();
    } catch (error) {
      alert((error && error.message ? error.message : 'تعذر فتح قاعدة البيانات المشفرة') + '\nأعد تحميل الصفحة وحاول مرة أخرى. لم يتم حذف البيانات.');
      return;
    }
  }
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
  }
  if (window.hydrateStaticIcons) window.hydrateStaticIcons();
  updateThemeButtonIcon();

  const meta = window.SyncEngine ? SyncEngine.getMeta() : { dirtyServer: false };
  const localDb = window.SyncEngine ? await SyncEngine.loadLocalDb() : null;

  let serverDb = null;
  if (!window.SyncEngine || SyncEngine.isLocalServerHost()) {
    try {
      const res = await fetch('/api/data', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        APP.serverOnline = true;
        if (json && json.data) serverDb = json.data;
      }
    } catch (_) {
      APP.serverOnline = false;
    }
  }

  if (window.SyncEngine && APP.serverOnline) {
    await SyncEngine.pullServerSyncConfig();
  }

  let loaded = null;
  let needPostInitSync = false;

  if (localDb && meta.dirtyServer) {
    loaded = localDb;
    needPostInitSync = APP.serverOnline;
  } else if (serverDb && localDb) {
    const serverTime = Date.parse(serverDb._updatedAt || serverDb._savedAt || '') || 0;
    const localTime = Date.parse(localDb._updatedAt || localDb._savedAt || '') || 0;
    loaded = localTime > serverTime ? localDb : serverDb;
    if (localTime > serverTime && APP.serverOnline) needPostInitSync = true;
  } else {
    loaded = serverDb || localDb;
  }

  if (!loaded) {
    try {
      const ls = localStorage.getItem('secutech_erp_db_v1');
      if (ls) loaded = JSON.parse(ls);
    } catch (_) {}
  }

  const needsCleanReset = !localStorage.getItem('camtech_clean_v2') && (!loaded || loaded.version === '1.0.0');
  if (!loaded || !loaded.items || needsCleanReset) {
    loaded = window.SECUTECH_SEED();
    APP.db = loaded;
    localStorage.setItem('camtech_clean_v2', '1');
    saveDb(true);
  } else {
    APP.db = loaded;
    localStorage.setItem('camtech_clean_v2', '1');
    if (window.SyncEngine && loaded === serverDb) {
      SyncEngine.saveLocalDb(APP.db, false);
    }
  }

  normalizeDbStructure();
  await migrateLegacyPinsAndRequireAdminSetup();
  await requireStartupAuthentication();
  updateHeaderMeta();
  renderSidebar();
  navigateTo(APP.currentView);
  if (typeof initTrialGuard === 'function') initTrialGuard();
  if (typeof runDailyAutoSnapshot === 'function') runDailyAutoSnapshot();
  if (typeof checkBackupReminder === 'function') setTimeout(checkBackupReminder, 2500);

  if (window.SyncEngine) {
    SyncEngine.startAutoSyncListeners();
    SyncEngine.updateSyncBadges();
    if (needPostInitSync) {
      SyncEngine.syncWithLocalServer({ silent: false }).then(() => SyncEngine.updateSyncBadges());
    } else if (navigator.onLine) {
      const updatedMeta = SyncEngine.getMeta();
      if (updatedMeta.cloudUrl && updatedMeta.autoCloudSync !== false) {
        SyncEngine.syncWithCloud('sync', { silent: true }).then(() => SyncEngine.updateSyncBadges());
      }
    }
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  document.addEventListener('click', (e) => {
    const box = document.getElementById('global-search-results');
    const wrap = document.querySelector('.topbar-search');
    if (box && wrap && !wrap.contains(e.target)) box.classList.add('hidden');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const modalRoot = document.getElementById('modal-root');
      if (modalRoot && !modalRoot.classList.contains('hidden')) {
        closeModal();
        return;
      }
      const box = document.getElementById('global-search-results');
      if (box) box.classList.add('hidden');
    } else if (e.key === 'F2') {
      e.preventDefault();
      const target = APP.currentView === 'pos'
        ? document.getElementById('pos-search-box')
        : document.getElementById('global-search-input');
      if (target) { target.focus(); target.select(); }
    } else if (e.key === 'F4' && APP.currentView === 'pos') {
      e.preventDefault();
      if (typeof window.finalizePosInvoice === 'function') window.finalizePosInvoice('a4');
    }
  });
}

function normalizeDbStructure() {
  const seed = window.SECUTECH_SEED();
  for (const key of Object.keys(seed)) {
    if (APP.db[key] == null) APP.db[key] = seed[key];
  }
}

function updateHeaderMeta() {
  const s = APP.db.settings || {};
  const brandEl = document.getElementById('brand-company-name');
  if (brandEl) brandEl.textContent = s.companyName || 'الأمان تكنولوجي';
  const u = getActiveUser();
  const uEl = document.getElementById('active-user-label');
  if (uEl && u) uEl.textContent = u.name;

  const posBtn = document.getElementById('topbar-quick-pos');
  const qtBtn = document.getElementById('topbar-quick-quote');
  if (posBtn) posBtn.style.display = canAccess('pos') ? '' : 'none';
  if (qtBtn) qtBtn.style.display = canAccess('quotations') ? '' : 'none';
}

function renderSidebar() {
  const nav = document.getElementById('sidebar-nav');
  if (!nav || !APP.db) return;
  const lowStockCount = (APP.db.items || []).filter(i => num(i.stock) <= num(i.minStock)).length;
  const openTickets = (APP.db.maintenanceTickets || []).filter(t => t.status !== 'تم التسليم').length;
  const activeProjects = (APP.db.projects || []).filter(p => p.stage !== 'تم التسليم والضمان').length;

  const html = [];
  let currentGroupLabel = null;
  let currentGroupItems = [];

  const flushGroup = () => {
    if (!currentGroupItems.length) return;
    if (currentGroupLabel) html.push(`<div class="nav-group-label">${esc(currentGroupLabel)}</div>`);
    html.push(...currentGroupItems);
    currentGroupItems = [];
  };

  for (const item of NAV_ITEMS) {
    if (item.group) {
      flushGroup();
      currentGroupLabel = item.group;
      continue;
    }
    if (!canAccess(item.id)) continue;
    let badge = '';
    if (item.id === 'inventory' && lowStockCount > 0) badge = `<span class="nav-badge">${lowStockCount}</span>`;
    if (item.id === 'maintenance' && openTickets > 0) badge = `<span class="nav-badge">${openTickets}</span>`;
    if (item.id === 'projects' && activeProjects > 0) badge = `<span class="nav-badge" style="background:rgba(56,189,248,0.18);color:#38BDF8;">${activeProjects}</span>`;
    currentGroupItems.push(`
      <button class="nav-item ${APP.currentView === item.id ? 'active' : ''}" onclick="navigateTo('${item.id}')">
        <span class="nav-item-left">${icon(item.iconKey, 17)}<span>${esc(item.label)}</span></span>
        ${badge}
      </button>
    `);
  }
  flushGroup();
  nav.innerHTML = html.join('');

  document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
    const v = btn.dataset.nav;
    btn.style.display = canAccess(v) ? '' : 'none';
    btn.classList.toggle('active', v === APP.currentView);
  });
}

function getWorkspaceTab(viewId) {
  return APP.openTabs.find(tab => !tab.recordType && (tab.view || tab.id) === viewId) || null;
}

function getWorkspaceTabById(tabId) {
  return APP.openTabs.find(tab => tab.id === tabId) || null;
}

function cloneWorkspaceValue(value) {
  return JSON.parse(JSON.stringify(value == null ? null : value));
}

function createWorkspaceTabState(viewId) {
  if (viewId === 'pos') {
    return {
      posCart: [],
      posState: {
        customerId: 'CUST-00', paymentMethod: 'نقدي', accountId: 'ACC-CASH',
        discount: 0, taxRate: 0, paid: '', notes: '', search: '',
        category: 'الكل', priceTier: 'sell'
      }
    };
  }
  if (viewId === 'invoices') return { invTab: 'list', invQuery: '', serialLookupQuery: '' };
  if (viewId === 'customers') return { custTab: 'customers' };
  return {};
}

function captureWorkspaceTabState(tab) {
  if (!tab || tab.recordType) return;
  const state = APP.workspaceTabStates[tab.id] || (APP.workspaceTabStates[tab.id] = createWorkspaceTabState(tab.view || tab.id));
  const view = tab.view || tab.id;
  if (view === 'pos') {
    state.posCart = cloneWorkspaceValue(APP.posCart);
    state.posState = cloneWorkspaceValue(APP.posState);
  } else if (view === 'invoices') {
    state.invTab = APP._invTab || 'list';
    state.invQuery = APP._invQuery || '';
    state.serialLookupQuery = APP._serialLookupQuery || '';
  } else if (view === 'customers') {
    state.custTab = APP._custTab || 'customers';
  }
}

function restoreWorkspaceTabState(tab) {
  if (!tab || tab.recordType) return;
  const view = tab.view || tab.id;
  const state = APP.workspaceTabStates[tab.id] || (APP.workspaceTabStates[tab.id] = createWorkspaceTabState(view));
  if (view === 'pos') {
    APP.posCart = cloneWorkspaceValue(state.posCart || []);
    APP.posState = { ...createWorkspaceTabState('pos').posState, ...(state.posState || {}) };
  } else if (view === 'invoices') {
    APP._invTab = state.invTab || 'list';
    APP._invQuery = state.invQuery || '';
    APP._serialLookupQuery = state.serialLookupQuery || '';
  } else if (view === 'customers') {
    APP._custTab = state.custTab || 'customers';
  }
}

function renderWorkspaceTabs() {
  const bar = document.getElementById('workspace-tabs');
  if (!bar) return;
  const tabs = APP.openTabs.filter(tab => canAccess(tab.view || tab.id));
  bar.innerHTML = tabs.map(tab => {
    const active = tab.id === APP.activeTabId;
    const view = tab.view || tab.id;
    const canDuplicate = !tab.recordType && ['pos', 'invoices', 'customers'].includes(view);
    return `<div class="workspace-tab ${active ? 'active' : ''}" role="presentation">
      <button class="workspace-tab-select" role="tab" aria-selected="${active}" onclick="activateWorkspaceTab('${tab.id}')">${esc(tab.title)}</button>
      ${canDuplicate ? `<button class="workspace-tab-duplicate" onclick="duplicateWorkspaceTab('${tab.id}')" aria-label="فتح نسخة مستقلة من ${esc(tab.title)}" title="فتح نسخة مستقلة">⧉</button>` : ''}
      <button class="workspace-tab-close" onclick="closeWorkspaceTab('${tab.id}')" aria-label="إغلاق ${esc(tab.title)}" title="إغلاق التبويب">×</button>
    </div>`;
  }).join('') + `<button class="workspace-tab-add" onclick="openWorkspaceTabPicker()" title="فتح شاشة جديدة" aria-label="فتح شاشة جديدة">+</button>`;
}

function activateWorkspaceTab(tabId) {
  const tab = getWorkspaceTabById(tabId);
  const viewId = tab && (tab.view || tab.id);
  if (!tab || !VIEW_META[viewId] || !canAccess(viewId)) return;
  const previous = getWorkspaceTabById(APP.activeTabId);
  if (previous && previous.id !== tab.id) {
    captureWorkspaceTabState(previous);
    const previousView = previous.view || previous.id;
    const duplicateView = APP.openTabs.some(item => item.id !== previous.id && (item.view || item.id) === previousView);
    if (duplicateView) {
      const previousPanel = document.getElementById('workspace-panel-' + previous.id);
      if (previousPanel) {
        previousPanel.innerHTML = '';
        previousPanel.dataset.needsRender = 'true';
      }
    }
  }
  restoreWorkspaceTabState(tab);
  APP.activeTabId = tab.id;
  APP.currentView = viewId;
  document.querySelectorAll('.workspace-panel').forEach(panel => {
    panel.hidden = panel.dataset.tabId !== tab.id;
  });
  const panel = document.getElementById('workspace-panel-' + tab.id);
  if (panel && (panel.dataset.needsRender === 'true' || !panel.childElementCount)) {
    renderWorkspaceTabContent(tab, panel);
    delete panel.dataset.needsRender;
  }
  const [title, sub] = VIEW_META[viewId];
  document.getElementById('page-title').textContent = tab.title || title;
  document.getElementById('page-subtitle').textContent = sub;
  renderWorkspaceTabs();
  renderSidebar();
}

function duplicateWorkspaceTab(tabId) {
  const source = getWorkspaceTabById(tabId);
  if (!source) return;
  navigateTo(source.view || source.id, true);
}

function renderWorkspaceTabContent(tab, panel) {
  if (!tab || !panel) return;
  if (tab.recordType === 'invoice' && typeof window.renderInvoiceWorkspace === 'function') {
    window.renderInvoiceWorkspace(panel, tab.recordId);
    return;
  }
  if (tab.recordType === 'customer' && typeof window.renderCustomerWorkspace === 'function') {
    window.renderCustomerWorkspace(panel, tab.recordId);
    return;
  }
  const renderer = APP.views[tab.view || tab.id];
  if (typeof renderer === 'function') renderer(panel);
  else panel.innerHTML = '<div class="card card-pad">جاري تحميل القسم...</div>';
}

function openRecordWorkspaceTab(recordType, recordId) {
  const config = recordType === 'invoice'
    ? { view: 'invoices', collection: APP.db.invoices || [], title: item => 'فاتورة ' + item.number }
    : recordType === 'customer'
      ? { view: 'customers', collection: APP.db.customers || [], title: item => 'العميل: ' + item.name }
      : null;
  if (!config || !canAccess(config.view)) return;
  const record = config.collection.find(item => item.id === recordId);
  if (!record) return showToast('السجل المطلوب غير موجود', 'error');
  const id = recordType + '-record-' + APP.nextWorkspaceTabId++;
  const tab = { id, view: config.view, title: config.title(record), recordType, recordId };
  APP.openTabs.push(tab);
  const panel = document.createElement('section');
  panel.id = 'workspace-panel-' + id;
  panel.className = 'workspace-panel';
  panel.dataset.view = config.view;
  panel.dataset.tabId = id;
  panel.hidden = true;
  document.getElementById('app-content').appendChild(panel);
  activateWorkspaceTab(id);
  toggleSidebar(false);
}

function openInvoiceWorkspace(invoiceId) {
  openRecordWorkspaceTab('invoice', invoiceId);
}

function openCustomerWorkspace(customerId) {
  openRecordWorkspaceTab('customer', customerId);
}

function openWorkspaceTabPicker() {
  const choices = NAV_ITEMS.filter(item => item.id && canAccess(item.id))
    .map(item => `<button class="workspace-picker-item" onclick="closeModal(); navigateTo('${item.id}')">${icon(item.iconKey,16)}<span>${esc(item.label)}</span></button>`).join('');
  openModal('فتح شاشة جديدة', `<div class="workspace-picker-grid">${choices}</div>`);
}

function closeWorkspaceTab(tabId) {
  const index = APP.openTabs.findIndex(tab => tab.id === tabId);
  if (index < 0) return;
  const wasActive = APP.activeTabId === tabId;
  const panel = document.getElementById('workspace-panel-' + tabId);
  if (panel) panel.remove();
  delete APP.workspaceTabStates[tabId];
  APP.openTabs.splice(index, 1);
  if (!APP.openTabs.length) {
    APP.activeTabId = null;
    navigateTo('dashboard');
    return;
  }
  if (wasActive) {
    const next = APP.openTabs[Math.max(0, index - 1)] || APP.openTabs[0];
    activateWorkspaceTab(next.id);
  } else {
    renderWorkspaceTabs();
  }
}

function navigateTo(viewId, forceNew = false) {
  if (!VIEW_META[viewId]) viewId = 'dashboard';
  if (!canAccess(viewId)) {
    showToast('ليس لديك صلاحية للوصول إلى هذا القسم', 'error');
    return;
  }
  let tab = forceNew ? null : getWorkspaceTab(viewId);
  if (!tab) {
    const duplicateIndex = APP.openTabs.filter(item => !item.recordType && (item.view || item.id) === viewId).length + 1;
    const instanceNumber = APP.nextWorkspaceTabId++;
    const id = duplicateIndex === 1 ? viewId : viewId + '-' + instanceNumber;
    const title = duplicateIndex === 1 ? VIEW_META[viewId][0] : VIEW_META[viewId][0] + ' (' + instanceNumber + ')';
    tab = { id, view: viewId, title };
    APP.openTabs.push(tab);
    APP.workspaceTabStates[id] = createWorkspaceTabState(viewId);
    const container = document.getElementById('app-content');
    const panel = document.createElement('section');
    panel.id = 'workspace-panel-' + id;
    panel.className = 'workspace-panel';
    panel.dataset.view = viewId;
    panel.dataset.tabId = id;
    panel.hidden = true;
    container.appendChild(panel);
    if (!APP.openTabs.some(item => item.id !== id && (item.view || item.id) === viewId)) {
      const renderer = APP.views[viewId];
      if (typeof renderer === 'function') renderer(panel);
      else panel.innerHTML = '<div class="card card-pad">جاري تحميل القسم...</div>';
    } else {
      panel.dataset.needsRender = 'true';
    }
  }
  activateWorkspaceTab(tab.id);
  toggleSidebar(false);
}

function refreshCurrentView() {
  renderSidebar();
  updateHeaderMeta();
  const activeTab = getWorkspaceTabById(APP.activeTabId);
  const panel = activeTab ? document.getElementById('workspace-panel-' + activeTab.id) : null;
  if (panel) {
    renderWorkspaceTabContent(activeTab, panel);
    delete panel.dataset.needsRender;
  }
}

function handleGlobalSearch(q) {
  const box = document.getElementById('global-search-results');
  const query = String(q || '').trim().toLowerCase();
  if (!query) {
    box.classList.add('hidden');
    return;
  }
  const hits = [];
  for (const it of APP.db.items || []) {
    if ((it.name + ' ' + it.code).toLowerCase().includes(query)) {
      hits.push({ tag: 'صنف', title: it.name, sub: `${it.code} • متاح: ${it.stock} • ${fmtMoney(it.sellPrice)}`, action: () => navigateTo('inventory') });
    }
  }
  if (canAccess('invoices')) {
    for (const sr of APP.db.serialRegistry || []) {
      if ((sr.serial + ' ' + sr.customerName).toLowerCase().includes(query)) {
        hits.push({ tag: 'سيريال', title: `${sr.serial} — ${sr.itemName}`, sub: `فاتورة ${sr.invoiceNo} • ضمان حتى ${sr.warrantyEnd}`, action: () => navigateTo('invoices') });
      }
    }
  }
  if (canAccess('customers')) {
    for (const c of APP.db.customers || []) {
      if ((c.name + ' ' + c.phone).toLowerCase().includes(query)) {
        hits.push({ tag: 'عميل', title: c.name, sub: `${c.phone} • رصيد: ${fmtMoney(c.balance)}`, action: () => navigateTo('customers') });
      }
    }
  }
  if (canAccess('projects')) {
    for (const p of APP.db.projects || []) {
      if ((p.title + ' ' + p.code + ' ' + p.customerName).toLowerCase().includes(query)) {
        hits.push({ tag: 'مشروع', title: p.title, sub: `${p.code} • ${p.stage}`, action: () => navigateTo('projects') });
      }
    }
  }
  if (canAccess('invoices')) {
    for (const inv of APP.db.invoices || []) {
      if ((inv.number + ' ' + inv.customerName).toLowerCase().includes(query)) {
        hits.push({ tag: 'فاتورة', title: `${inv.number} — ${inv.customerName}`, sub: `${fmtMoney(inv.total)} • ${fmtDate(inv.date)}`, action: () => navigateTo('invoices') });
      }
    }
  }

  if (!hits.length) {
    box.innerHTML = `<div class="p-3 text-xs text-muted">لا توجد نتائج مطابقة لـ "${esc(q)}"</div>`;
  } else {
    window._globalSearchHits = hits.slice(0, 12);
    box.innerHTML = window._globalSearchHits.map((h, idx) => `
      <div class="search-hit" onclick="window._globalSearchHits[${idx}].action(); document.getElementById('global-search-results').classList.add('hidden');">
        <div>
          <div class="font-bold text-sm">${esc(h.title)}</div>
          <div class="text-xs text-muted">${esc(h.sub)}</div>
        </div>
        <span class="badge badge-blue">${esc(h.tag)}</span>
      </div>
    `).join('');
  }
  box.classList.remove('hidden');
}

function openSwitchUserModal() {
  const users = APP.db.users || [];
  const activeId = APP.db.settings.activeUserId;
  openModal('تبديل المستخدم النشط', `
    <div class="flex flex-col gap-2">
      ${users.map(u => `
        <div class="elevated p-3 flex items-center justify-between">
          <div>
            <div class="font-bold">${esc(u.name)}</div>
            <div class="text-xs text-muted">الصلاحية: ${u.role === 'admin' ? 'مدير شامل' : u.role === 'cashier' ? 'مبيعات وكاشير' : 'مهندس تركيبات وصيانة'}</div>
          </div>
          ${u.id === activeId
            ? `<span class="badge badge-green">نشط حالياً</span>`
            : `<button class="btn btn-primary btn-sm" onclick="switchUser('${esc(u.id)}')">${icon('lock', 14)} دخول</button>`}
        </div>
      `).join('')}
      <button class="btn btn-ghost btn-sm" style="width:100%;margin-top:8px" onclick="localStorage.removeItem('camtech_trusted_login_v1'); closeModal(); showToast('سيُطلب PIN عند فتح البرنامج في المرة القادمة.','info')">إلغاء الدخول المباشر على هذا الجهاز</button>
    </div>
  `);
}

// User administration: role changes are restricted to an authenticated administrator.
window.openUserEditor = function (userId = '') {
  if (!requireAdmin('إدارة المستخدمين')) return;
  const current = (APP.db.users || []).find(x => x.id === userId) || { id: '', name: '', role: 'cashier' };
  openModal(userId ? 'تعديل مستخدم' : 'إضافة مستخدم', `
    <div class="flex flex-col gap-3">
      <div><label class="field-label">اسم المستخدم</label><input id="managed-user-name" maxlength="80" value="${esc(current.name)}" placeholder="الاسم الكامل"></div>
      <div><label class="field-label">الدور والصلاحيات</label><select id="managed-user-role"><option value="admin" ${current.role === 'admin' ? 'selected' : ''}>مدير شامل</option><option value="cashier" ${current.role === 'cashier' ? 'selected' : ''}>مبيعات وكاشير</option><option value="tech" ${current.role === 'tech' ? 'selected' : ''}>مهندس / فني</option></select></div>
      <p class="text-xs text-muted">يجب تعيين PIN مستقل لكل مستخدم قبل استخدام حسابه.</p>
    </div>`,
    `<button class="btn btn-primary" onclick="saveManagedUser('${esc(userId)}')">حفظ المستخدم</button>`);
};
window.saveManagedUser = function (userId = '') {
  if (!requireAdmin('إدارة المستخدمين')) return;
  const name = String(document.getElementById('managed-user-name')?.value || '').trim();
  const role = String(document.getElementById('managed-user-role')?.value || '');
  if (!name || name.length > 80) return showToast('أدخل اسماً صحيحاً للمستخدم.', 'error');
  if (!Object.prototype.hasOwnProperty.call(ROLE_ALLOWED_VIEWS, role)) return showToast('الدور المحدد غير صالح.', 'error');
  APP.db.users = Array.isArray(APP.db.users) ? APP.db.users : [];
  const existing = APP.db.users.find(x => x.id === userId);
  if (existing) {
    if (existing.role === 'admin' && role !== 'admin' && APP.db.users.filter(x => x.role === 'admin').length <= 1) return showToast('لا يمكن سحب صلاحية آخر مدير بالنظام.', 'error');
    existing.name = name; existing.role = role;
  } else APP.db.users.push({ id: uid('USR'), name, role });
  saveDb(); closeModal(); refreshCurrentView();
  showToast(existing ? 'تم تحديث المستخدم.' : 'تم إنشاء المستخدم. عيّن له PIN الآن.', 'success');
};
window.setUserPin = function (userId) {
  if (!requireAdmin('إدارة رموز PIN')) return;
  const user = (APP.db.users || []).find(x => x.id === userId);
  if (!user) return showToast('المستخدم غير موجود.', 'error');
  openSetPinModal(user, false);
};
window.deleteManagedUser = function (userId) {
  if (!requireAdmin('حذف المستخدمين')) return;
  const users = APP.db.users || []; const user = users.find(x => x.id === userId);
  if (!user) return;
  if (user.id === 'u_admin') return showToast('لا يمكن حذف حساب المدير الأساسي.', 'error');
  if (user.id === (APP.db.settings || {}).activeUserId) return showToast('لا يمكن حذف المستخدم النشط. بدّل إلى حساب مدير آخر أولاً.', 'error');
  if (user.role === 'admin' && users.filter(x => x.role === 'admin').length <= 1) return showToast('لا يمكن حذف آخر مدير بالنظام.', 'error');
  if (!window.confirm(`تأكيد حذف المستخدم «${user.name}»؟`)) return;
  APP.db.users = users.filter(x => x.id !== userId);
  saveDb(); refreshCurrentView(); showToast('تم حذف المستخدم.', 'success');
};

// PIN security: PBKDF2-SHA-256 with a unique random salt per user.
const PIN_HASH_ITERATIONS = 310000;

function bytesToHex(bytes) {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  if (!/^(?:[0-9a-f]{2})+$/i.test(String(hex || ''))) return new Uint8Array();
  return new Uint8Array(String(hex).match(/.{2}/g).map(x => parseInt(x, 16)));
}

async function derivePinHash(pin, saltHex, iterations = PIN_HASH_ITERATIONS) {
  if (!window.crypto || !crypto.subtle || !crypto.getRandomValues) {
    throw new Error('يتطلب تأمين PIN متصفحاً آمناً يدعم WebCrypto (HTTPS أو localhost).');
  }
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, material, 256);
  return { algorithm: 'PBKDF2-SHA-256', iterations, length: String(pin).length, salt: bytesToHex(salt), hash: bytesToHex(new Uint8Array(bits)) };
}

async function verifyPinHash(pin, record) {
  if (!record || record.algorithm !== 'PBKDF2-SHA-256' || !record.salt || !record.hash) return false;
  const iterations = Number(record.iterations);
  const saltBytes = hexToBytes(record.salt);
  const expectedHash = hexToBytes(record.hash);
  // رفض السجلات التالفة أو ذات كلفة اشتقاق غير محدودة قبل تشغيل PBKDF2.
  if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 1000000) return false;
  if (saltBytes.length !== 16 || expectedHash.length !== 32) return false;
  const derived = await derivePinHash(pin, record.salt, iterations);
  const actualHash = hexToBytes(derived.hash);
  let diff = 0;
  for (let i = 0; i < actualHash.length; i++) diff |= actualHash[i] ^ expectedHash[i];
  return diff === 0;
}

function validNewPin(pin) {
  return /^\d{4}$/.test(String(pin || ''));
}

// طول PIN محفوظ داخل سجل التجزئة؛ hash نفسه كائن وليس نص PIN.
// التحقق من المجال يمنع بيانات تالفة من تعطيل شاشة الدخول.
function getPinLength(user) {
  const length = Number(user && user.pinHash && user.pinHash.length);
  return Number.isInteger(length) && length >= 4 && length <= 12 ? length : 4;
}

function openSetPinModal(u, firstSetup = false) {
  openModal(firstSetup ? 'تأمين حساب المدير' : `إنشاء رمز PIN — ${u.name}`, `
    <div class="flex flex-col gap-3">
      <p class="text-sm text-sub">${firstSetup ? 'تم إيقاف رمز المدير الافتراضي. أنشئ رمزاً جديداً من 4 أرقام للمتابعة.' : 'أنشئ رمز PIN من 4 أرقام لهذا المستخدم.'}</p>
      <div><label class="field-label">رمز PIN الجديد</label><input id="new-pin-value" type="password" inputmode="numeric" autocomplete="new-password" maxlength="4" placeholder="4 أرقام"></div>
      <div><label class="field-label">تأكيد رمز PIN</label><input id="new-pin-confirm" type="password" inputmode="numeric" autocomplete="new-password" maxlength="12" placeholder="أعد إدخال الرمز"></div>
      <div id="new-pin-error" class="text-xs" style="color:#ef4444;display:none"></div>
    </div>
  `, `<button class="btn btn-primary" onclick="saveNewUserPin('${esc(u.id)}', ${firstSetup ? 'true' : 'false'})">حفظ الرمز</button>`, 'lg');
}

window.saveNewUserPin = async function (userId, firstSetup) {
  const u = (APP.db.users || []).find(x => x.id === userId);
  const pin = document.getElementById('new-pin-value')?.value || '';
  const confirmPin = document.getElementById('new-pin-confirm')?.value || '';
  const err = document.getElementById('new-pin-error');
  const fail = message => { if (err) { err.textContent = message; err.style.display = 'block'; } };
  if (!u) return;
  if (!validNewPin(pin)) return fail('يجب أن يكون الرمز 4 أرقام بالضبط.');
  if (pin !== confirmPin) return fail('الرمزان غير متطابقين.');
  try {
    u.pinHash = await derivePinHash(pin);
    delete u.pin;
    saveDb(true);
    if (firstSetup) showToast('تم تأمين حساب المدير. احتفظ بالرمز في مكان آمن.', 'success');
    else showToast('تم حفظ رمز PIN للمستخدم.', 'success');
    if (firstSetup) window._mandatoryPinSetup = false;
    if (firstSetup || window._startupAuthPending) {
      window._startupAuthPending = false;
      completeUserSwitch(u);
    } else if (window._pinTargetUser && window._pinTargetUser.id === u.id) {
      // إنشاء PIN أثناء تبديل الحساب يجب أن ينهي التبديل بعد الحفظ.
      completeUserSwitch(u);
    } else {
      closeModal();
    }
    if (typeof refreshCurrentView === 'function') refreshCurrentView();
  } catch (e) {
    fail(e && e.message ? e.message : 'تعذر إنشاء رمز PIN الآمن.');
  }
};

async function migrateLegacyPinsAndRequireAdminSetup() {
  const users = APP.db.users || [];
  const admin = users.find(u => u.id === 'u_admin') || users.find(u => u.role === 'admin');
  let changed = false;
  for (const u of users) {
    if (u.pinHash) { if (Object.prototype.hasOwnProperty.call(u, 'pin')) { delete u.pin; changed = true; } continue; }
    if (u.pin && !(u === admin && String(u.pin) === '1234')) {
      try { u.pinHash = await derivePinHash(String(u.pin)); delete u.pin; changed = true; }
      catch (e) { console.error('PIN migration failed', e); }
    }
  }
  if (changed) saveDb(true);
  if (admin && (!admin.pinHash || admin.pin === '1234')) {
    window._mandatoryPinSetup = true;
    await new Promise(resolve => {
      openSetPinModal(admin, true);
      const original = window.saveNewUserPin;
      window.saveNewUserPin = async function (id, firstSetup) {
        await original(id, firstSetup);
        if (admin.pinHash) resolve();
      };
    });
  }
}

const TRUSTED_LOGIN_KEY = 'camtech_trusted_login_v1';

function hasTrustedLoginForUser(user) {
  if (!user || !user.id) return false;
  try {
    const saved = JSON.parse(localStorage.getItem(TRUSTED_LOGIN_KEY) || 'null');
    return Boolean(saved && saved.userId === user.id && saved.deviceId === getDeviceId());
  } catch (_) {
    return false;
  }
}

async function requireStartupAuthentication() {
  const users = APP.db.users || [];
  const active = users.find(u => u.id === (APP.db.settings || {}).activeUserId) || users[0];
  if (!active || hasTrustedLoginForUser(active)) return;
  await new Promise(resolve => {
    window._startupAuthResolve = resolve;
    if (active.pinHash) openPinModal(active);
    else {
      window._startupAuthPending = true;
      openSetPinModal(active, false);
    }
  });
}

function switchUser(userId) {
  try { localStorage.removeItem(TRUSTED_LOGIN_KEY); } catch (_) {}
  const u = (APP.db.users || []).find(x => x.id === userId);
  if (!u) return;
  if (!u.pinHash && !u.pin) { window._pinTargetUser = u; openSetPinModal(u, false); return; }
  if (u.pin && !u.pinHash) { window._pinTargetUser = u; openSetPinModal(u, false); return; }
  openPinModal(u);
}

function openPinModal(u) {
  window._pinEntry = '';
  window._pinTargetUser = u;
  const maxLen = getPinLength(u);
  openModal(`أدخل رمز PIN — ${u.name}`, `
    <div class="pin-pad-wrap text-center">
      <div class="text-xs text-sub">أدخل رمز المرور المكون من ${maxLen} أرقام</div>
      <div id="pin-dots-box" class="pin-dots">${Array.from({ length: maxLen }, () => `<span class="pin-dot"></span>`).join('')}</div>
      <div class="pin-grid">
        ${[1,2,3,4,5,6,7,8,9].map(n => `<button type="button" class="pin-key" onclick="pressPinKey('${n}')">${n}</button>`).join('')}
        <button type="button" class="pin-key text-xs" onclick="pressPinKey('clear')">مسح</button>
        <button type="button" class="pin-key" onclick="pressPinKey('0')">0</button>
        <button type="button" class="pin-key text-xs" onclick="pressPinKey('back')">⌫</button>
      </div>
    </div>
  `, typeof window._startupAuthResolve === 'function'
    ? ''
    : `<button class="btn btn-ghost" onclick="openSwitchUserModal()">رجوع</button>`);
}

window.pressPinKey = function (k) {
  const u = window._pinTargetUser;
  if (!u) return;
  const targetLen = getPinLength(u);
  if (k === 'clear') window._pinEntry = '';
  else if (k === 'back') window._pinEntry = window._pinEntry.slice(0, -1);
  else if (/^\d$/.test(String(k)) && window._pinEntry.length < targetLen) window._pinEntry += k;
  const dots = document.querySelectorAll('#pin-dots-box .pin-dot');
  dots.forEach((d, idx) => d.classList.toggle('filled', idx < window._pinEntry.length));
  if (window._pinEntry.length === targetLen && !window._pinVerifying) {
    window._pinVerifying = true;
    const entered = window._pinEntry;
    verifyPinHash(entered, u.pinHash).then(ok => {
      if (window._pinTargetUser !== u) return;
      if (ok) { window._pinEntry = ''; completeUserSwitch(u); }
      else { window._pinEntry = ''; dots.forEach(d => d.classList.remove('filled')); showToast('رمز PIN غير صحيح!', 'error'); }
    }).catch(e => { window._pinEntry = ''; dots.forEach(d => d.classList.remove('filled')); showToast(e.message || 'تعذر التحقق من PIN', 'error'); }).finally(() => { window._pinVerifying = false; });
  }
};

function completeUserSwitch(u) {
  APP.db.settings.activeUserId = u.id;
  try {
    localStorage.setItem(TRUSTED_LOGIN_KEY, JSON.stringify({
      userId: u.id,
      deviceId: getDeviceId(),
      trustedAt: new Date().toISOString()
    }));
  } catch (_) {}
  saveDb();
  updateHeaderMeta();
  renderSidebar();
  if (typeof window._startupAuthResolve === 'function') {
    const resolveStartup = window._startupAuthResolve;
    window._startupAuthResolve = null;
    window._allowStartupAuthClose = true;
    closeModal();
    window._allowStartupAuthClose = false;
    resolveStartup();
  } else {
    closeModal();
  }
  if (!canAccess(APP.currentView)) navigateTo('dashboard');
  else refreshCurrentView();
  showToast(`مرحباً ${u.name}`, 'success');
}

function printHtmlDocument(html, thermal = false) {
  const area = document.getElementById('print-area');
  area.innerHTML = `<div class="${thermal ? 'print-thermal' : 'print-a4'}">${html}</div>`;
  setTimeout(() => window.print(), 100);
}

function recordTreasuryTx(type, accountId, amount, category, ref, note) {
  const val = num(amount);
  if (val <= 0) return;
  const acc = (APP.db.accounts || []).find(a => a.id === accountId) || APP.db.accounts[0];
  if (!acc) return;
  if (type === 'in') acc.balance = num(acc.balance) + val;
  else acc.balance = num(acc.balance) - val;
  APP.db.treasuryTx.unshift({
    id: uid('TX'),
    date: new Date().toISOString(),
    type,
    accountId: acc.id,
    amount: val,
    category,
    ref,
    note
  });
}

window.addEventListener('DOMContentLoaded', initApp);


// ==================== نظام الفترة التجريبية (3 أيام) والتفعيل بكود الجهاز ====================
const TRIAL_DURATION_MS = 3 * 24 * 60 * 60 * 1000;
const TRIAL_START_KEY = 'camtech_trial_start_v1';
const TRIAL_END_KEY = 'camtech_trial_end_v1';
const TRIAL_UNLOCK_KEY = 'camtech_trial_unlocked_v1';
const DEVICE_ID_KEY = 'camtech_device_id_v1';
// لا يوجد تحقق ترخيص آمن داخل تطبيق الويب وحده؛ يلزم خادم يتحقق من التراخيص.
let trialCheckTimer = null;

function getDeviceId() {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (id && /^CT-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(id)) return id;
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let raw = '';
  try {
    const arr = new Uint8Array(8);
    crypto.getRandomValues(arr);
    for (let i = 0; i < 8; i++) raw += chars[arr[i] % chars.length];
  } catch (_) {
    for (let i = 0; i < 8; i++) raw += chars[Math.floor(Math.random() * chars.length)];
  }
  id = `CT-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
  localStorage.setItem(DEVICE_ID_KEY, id);
  return id;
}

function generateExpectedActivationCode() {
  // لا تُنشأ أكواد التفعيل داخل العميل؛ أي سر داخل JavaScript يمكن استخراجه.
  return null;
}

function getTrialState() {
  // Legacy unlock flag is intentionally not trusted: a client-side boolean is forgeable.
  if (localStorage.getItem(TRIAL_UNLOCK_KEY) === '1') localStorage.removeItem(TRIAL_UNLOCK_KEY);
  const now = Date.now();
  let end = Number(localStorage.getItem(TRIAL_END_KEY) || 0);
  if (!end || Number.isNaN(end)) {
    let start = Number(localStorage.getItem(TRIAL_START_KEY) || 0);
    if (!start || Number.isNaN(start)) {
      start = now;
      localStorage.setItem(TRIAL_START_KEY, String(start));
    }
    end = start + TRIAL_DURATION_MS;
    localStorage.setItem(TRIAL_END_KEY, String(end));
  }
  const remainingMs = end - now;
  return { unlocked: false, expired: remainingMs <= 0, remainingMs: Math.max(0, remainingMs) };
}

function copyDeviceId() {
  const id = getDeviceId();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(id).then(() => {
      if (typeof showToast === 'function') showToast('تم نسخ كود الجهاز: ' + id, 'success');
    }).catch(() => {});
  } else {
    const inp = document.getElementById('trial-device-id-box');
    if (inp) { inp.select(); document.execCommand('copy'); }
    if (typeof showToast === 'function') showToast('تم نسخ كود الجهاز: ' + id, 'success');
  }
}

async function submitTrialActivation() {
  const errEl = document.getElementById('trial-activation-error');
  const input = document.getElementById('trial-activation-input');
  try {
    if (!window.CamTechLicensing) throw new Error('مكون التراخيص غير محمل');
    const result = await CamTechLicensing.activate(input ? input.value : '', getDeviceId());
    if (errEl) errEl.style.display = 'none';
    const lock = document.getElementById('camtech-trial-lock'); if (lock) lock.remove();
    const banner = document.getElementById('camtech-trial-banner'); if (banner) banner.remove();
    if (typeof showToast === 'function') showToast(result.grace ? 'تم التفعيل — الاشتراك في فترة السماح' : 'تم تفعيل الترخيص بنجاح', 'success');
    checkTrialStatus();
  } catch (error) {
    if (errEl) { errEl.textContent = error.message || 'تعذر التحقق من الترخيص'; errEl.style.display = 'block'; }
    if (typeof showToast === 'function') showToast(error.message || 'فشل التفعيل', 'error');
  }
}

function openTrialActivationModal() {
  renderTrialLockOverlay(true);
}

function renderTrialLockOverlay(allowClose = false) {
  let el = document.getElementById('camtech-trial-lock');
  if (el) el.remove();
  const deviceId = getDeviceId();
  el = document.createElement('div');
  el.id = 'camtech-trial-lock';
  el.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(10,15,22,0.92);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl;';
  el.innerHTML = `
    <div style="background:var(--surface,#111a27);color:var(--text,#f8fafc);border:1px solid rgba(59,130,246,0.35);border-radius:16px;max-width:440px;width:100%;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,0.5);text-align:center;">
      <div style="font-size:20px;font-weight:800;margin-bottom:8px;">${allowClose ? 'تفعيل النسخة الكاملة — CamTech' : 'انتهت الفترة التجريبية المجانية (3 أيام)'}</div>
      <p style="font-size:13px;opacity:0.85;line-height:1.7;margin-bottom:14px;">
        ${allowClose ? 'أرسل كود الجهاز للدعم للحصول على كود الترخيص الموقع الخاص بهذا الجهاز:' : 'شكراً لتجربتك برنامج CamTech. خدمة التفعيل الآمن قيد التجهيز؛ بياناتك المحلية لا تُحذف عند انتهاء الفترة التجريبية.'}
      </p>
      <div style="background:rgba(15,23,42,0.85);border:1px dashed rgba(59,130,246,0.5);border-radius:10px;padding:10px 12px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <span style="font-size:12px;opacity:0.75;">كود الجهاز:</span>
        <input id="trial-device-id-box" type="text" readonly value="${deviceId}" dir="ltr" style="background:transparent;border:none;color:#38bdf8;font-weight:800;font-size:15px;letter-spacing:1px;width:155px;text-align:center;outline:none;">
        <button type="button" onclick="copyDeviceId()" style="background:rgba(56,189,248,0.18);color:#38bdf8;border:1px solid rgba(56,189,248,0.4);border-radius:8px;padding:5px 10px;font-size:12px;font-weight:700;cursor:pointer;">نسخ</button>
      </div>
      <input id="trial-activation-input" type="text" dir="ltr" placeholder="أدخل كود الترخيص الموقع لهذا الجهاز" style="width:100%;padding:12px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:rgba(15,23,42,0.7);color:#fff;font-size:15px;text-align:center;margin-bottom:10px;box-sizing:border-box;">
      <div id="trial-activation-error" style="display:none;color:#f87171;font-size:13px;margin-bottom:10px;"></div>
      <div style="display:flex;gap:8px;justify-content:center;">
        <button type="button" onclick="submitTrialActivation()" style="flex:1;padding:11px 16px;border-radius:10px;border:none;background:#2563eb;color:#fff;font-weight:700;font-size:14px;cursor:pointer;">تفعيل البرنامج</button>
        ${allowClose ? '<button type="button" onclick="document.getElementById(\'camtech-trial-lock\').remove()" style="padding:11px 16px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:#cbd5e1;font-weight:600;cursor:pointer;">إغلاق</button>' : ''}
      </div>
    </div>
  `;
  document.body.appendChild(el);
  const inp = document.getElementById('trial-activation-input');
  if (inp) {
    inp.focus();
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitTrialActivation(); });
  }
}

function renderTrialBanner(remainingMs) {
  const days = Math.floor(remainingMs / 86400000);
  const hours = Math.floor((remainingMs % 86400000) / 3600000);
  let banner = document.getElementById('camtech-trial-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'camtech-trial-banner';
    banner.style.cssText = 'position:fixed;bottom:12px;left:12px;z-index:9990;background:rgba(15,23,42,0.92);color:#e2e8f0;border:1px solid rgba(59,130,246,0.4);border-radius:999px;padding:6px 12px;font-size:12px;display:flex;align-items:center;gap:8px;box-shadow:0 6px 20px rgba(0,0,0,0.3);direction:rtl;';
    document.body.appendChild(banner);
  }
  banner.innerHTML = `<span>متبقي: <strong>${days}</strong> يوم و<strong>${hours}</strong> ساعة</span><button type="button" onclick="openTrialActivationModal()" style="background:#2563eb;color:#fff;border:none;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700;cursor:pointer;">تفعيل</button>`;
}

async function checkTrialStatus() {
  if (window.CamTechLicensing) {
    const license = await CamTechLicensing.current(getDeviceId());
    if (license.valid) {
      const lock = document.getElementById('camtech-trial-lock'); if (lock) lock.remove();
      const banner = document.getElementById('camtech-trial-banner'); if (banner) banner.remove();
      return;
    }
  }
  const st = getTrialState();
  if (st.unlocked) {
    const b = document.getElementById('camtech-trial-banner');
    if (b) b.remove();
    return;
  }
  if (st.expired) {
    const b = document.getElementById('camtech-trial-banner');
    if (b) b.remove();
    if (!document.getElementById('camtech-trial-lock')) renderTrialLockOverlay(false);
  } else {
    renderTrialBanner(st.remainingMs);
  }
}

function initTrialGuard() {
  getDeviceId();
  checkTrialStatus();
  if (trialCheckTimer) clearInterval(trialCheckTimer);
  trialCheckTimer = setInterval(checkTrialStatus, 60000);
}


// ==================== النسخ الاحتياطي التلقائي المحلي (آخر 7 أيام) ====================
const AUTO_SNAPSHOTS_KEY = 'camtech_auto_snapshots_v1';
const LAST_EXT_BACKUP_KEY = 'camtech_last_external_backup_v1';
const BACKUP_REMINDER_DISMISS_KEY = 'camtech_backup_remind_dismiss_v1';

function getAutoSnapshots() {
  try {
    const arr = JSON.parse(localStorage.getItem(AUTO_SNAPSHOTS_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

async function runDailyAutoSnapshot(force = false) {
  if (!APP || !APP.db || !window.SyncEngine || !SyncEngine.isDatabaseVaultReady()) return false;
  const today = new Date().toISOString().slice(0, 10);
  let snaps = getAutoSnapshots();
  const existingIdx = snaps.findIndex(s => s.date === today);
  if (!force && existingIdx !== -1) {
    // Update today's snapshot at most once every 30 minutes
    const lastMs = Date.parse(snaps[existingIdx].savedAt || '') || 0;
    if (Date.now() - lastMs < 30 * 60 * 1000) return false;
  }
  // ترحيل لقطات الإصدارات السابقة إلى صيغة مشفرة قبل حفظ اللقطة الجديدة.
  for (const oldSnap of snaps) {
    if (oldSnap && oldSnap.data && !SyncEngine.isEncryptedBackup(oldSnap.data)) {
      oldSnap.data = await SyncEngine.encryptBackupEnvelope(oldSnap.data);
    }
  }
  const entry = {
    date: today,
    savedAt: new Date().toISOString(),
    invoicesCount: (APP.db.invoices || []).length,
    itemsCount: (APP.db.items || []).length,
    data: await SyncEngine.encryptBackupEnvelope(APP.db)
  };
  if (existingIdx !== -1) snaps[existingIdx] = entry;
  else snaps.unshift(entry);
  // الاحتفاظ بآخر 7 أيام فقط لتقليل استهلاك مساحة التخزين المحلية.
  snaps = snaps.slice(0, 7);
  while (snaps.length > 0) {
    try {
      localStorage.setItem(AUTO_SNAPSHOTS_KEY, JSON.stringify(snaps));
      return true;
    } catch (_) {
      snaps.pop();
    }
  }
  return false;
}

async function restoreAutoSnapshot(dateStr) {
  const snaps = getAutoSnapshots();
  const snap = snaps.find(s => s.date === dateStr);
  if (!snap || !snap.data) return showToast('النسخة غير متوفرة', 'error');
  openModal('استرجاع نسخة تلقائية', `هل تريد استرجاع نسخة يوم <strong>${esc(dateStr)}</strong>؟<br><span class="text-xs text-muted">سيتم استبدال البيانات الحالية بهذه النسخة.</span>`, async () => {
    try {
      const restored = SyncEngine.isEncryptedBackup(snap.data)
        ? await SyncEngine.decryptBackupEnvelope(snap.data)
        : JSON.parse(JSON.stringify(snap.data)); // توافق رجعي مع اللقطات القديمة قبل ترحيلها.
      APP.db = restored;
      normalizeDbStructure();
      await saveDb(true);
      closeModal();
      refreshCurrentView();
      showToast('تم استرجاع نسخة يوم ' + dateStr + ' بنجاح', 'success');
    } catch (err) { showToast('فشل استرجاع النسخة: ' + err.message, 'error'); }
  }, 'استرجاع النسخة', 'btn-primary');
}

function markExternalBackupDone() {
  localStorage.setItem(LAST_EXT_BACKUP_KEY, String(Date.now()));
  const el = document.getElementById('camtech-backup-reminder');
  if (el) el.remove();
}

function checkBackupReminder() {
  if (!APP || !APP.db) return;
  const hasData = (APP.db.invoices || []).length > 0 || (APP.db.items || []).length > 0 || (APP.db.projects || []).length > 0;
  if (!hasData) return;
  const lastBackup = Number(localStorage.getItem(LAST_EXT_BACKUP_KEY) || 0);
  const lastDismiss = Number(localStorage.getItem(BACKUP_REMINDER_DISMISS_KEY) || 0);
  const now = Date.now();
  if (now - lastBackup < 24 * 60 * 60 * 1000) return;
  if (now - lastDismiss < 12 * 60 * 60 * 1000) return;
  if (document.getElementById('camtech-backup-reminder')) return;

  const bar = document.createElement('div');
  bar.id = 'camtech-backup-reminder';
  bar.style.cssText = 'position:fixed;bottom:52px;left:12px;z-index:9989;background:rgba(15,23,42,0.95);color:#f8fafc;border:1px solid rgba(16,185,129,0.5);border-radius:12px;padding:8px 12px;font-size:12px;display:flex;align-items:center;gap:8px;box-shadow:0 8px 24px rgba(0,0,0,0.35);direction:rtl;max-width:calc(100vw - 24px);flex-wrap:wrap;';
  bar.innerHTML = `
    <span>يفضل حفظ نسخة احتياطية اليوم</span>
    <button type="button" onclick="markExternalBackupDone(); if(window.SyncEngine) SyncEngine.shareBackupFile();" style="background:#10b981;color:#fff;border:none;border-radius:8px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;">إرسال لواتساب</button>
    <button type="button" onclick="if(typeof exportDbJson==='function') exportDbJson();" style="background:#2563eb;color:#fff;border:none;border-radius:8px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;">تنزيل ملف</button>
    <button type="button" onclick="localStorage.setItem('${BACKUP_REMINDER_DISMISS_KEY}', String(Date.now())); document.getElementById('camtech-backup-reminder').remove();" style="background:transparent;color:#94a3b8;border:none;font-size:14px;cursor:pointer;padding:0 4px;">✕</button>
  `;
  document.body.appendChild(bar);
}


// ==================== النسخ التلقائي إلى Gmail العميل عند كل حركة ====================
const GOOGLE_OAUTH_CLIENT_ID = '1031921592253-rs175eu9fbqa2a49j77vh90e1i7j9oju.apps.googleusercontent.com';
const GMAIL_EMAIL_KEY = 'camtech_gmail_oauth_email_v1';
const GMAIL_PENDING_KEY = 'camtech_gmail_pending_v1';
const GMAIL_LAST_SENT_KEY = 'camtech_gmail_last_sent_v1';
const GMAIL_AUTO_CONSENT_KEY = 'camtech_gmail_auto_consent_v1';
let gmailAccessToken = '';
let gmailTokenExpiry = 0;
let gmailDebounceTimer = null;
let gmailSending = false;

function getGoogleClientId() {
  return (GOOGLE_OAUTH_CLIENT_ID || localStorage.getItem('camtech_google_client_id_v1') || '').trim();
}

function connectClientGmail(silent = false) {
  const clientId = getGoogleClientId();
  if (!clientId) {
    if (!silent) showToast('يرجى إضافة Google Client ID أولاً في الإعدادات لتفعيل ربط Gmail', 'error');
    return;
  }
  if (!window.google || !google.accounts || !google.accounts.oauth2) {
    if (!silent) showToast('خدمة Google غير محملة (تأكد من الاتصال بالإنترنت)', 'error');
    return;
  }
  const tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: 'https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/userinfo.email',
    prompt: silent ? '' : 'consent',
    callback: async (resp) => {
      if (!resp || resp.error || !resp.access_token) {
        if (!silent) showToast('تعذر ربط حساب Gmail', 'error');
        return;
      }
      gmailAccessToken = resp.access_token;
      gmailTokenExpiry = Date.now() + ((Number(resp.expires_in) || 3500) * 1000);
      try {
        const uRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
          headers: { Authorization: 'Bearer ' + gmailAccessToken }
        });
        if (uRes.ok) {
          const u = await uRes.json();
          if (u && u.email) localStorage.setItem(GMAIL_EMAIL_KEY, u.email);
        }
      } catch (_) {}
      if (!silent) {
        showToast('تم ربط حساب Gmail بنجاح للنسخ التلقائي!', 'success');
        if (typeof refreshCurrentView === 'function') refreshCurrentView();
      }
      if (localStorage.getItem(GMAIL_PENDING_KEY) === '1' && localStorage.getItem(GMAIL_AUTO_CONSENT_KEY) === '1') {
        flushGmailAutoBackup();
      }
    }
  });
  tokenClient.requestAccessToken();
}

function disconnectClientGmail() {
  gmailAccessToken = '';
  gmailTokenExpiry = 0;
  localStorage.removeItem(GMAIL_EMAIL_KEY);
  localStorage.removeItem(GMAIL_PENDING_KEY);
  showToast('تم فصل حساب Gmail', 'info');
  if (typeof refreshCurrentView === 'function') refreshCurrentView();
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function utf8ToBase64Url(str) {
  return utf8ToBase64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function flushGmailAutoBackup(manual = false) {
  if (gmailSending) return;
  const email = localStorage.getItem(GMAIL_EMAIL_KEY);
  if (!email) return;
  if (!navigator.onLine) {
    localStorage.setItem(GMAIL_PENDING_KEY, '1');
    return;
  }
  if (!gmailAccessToken || Date.now() >= gmailTokenExpiry - 60000) {
    localStorage.setItem(GMAIL_PENDING_KEY, '1');
    connectClientGmail(true);
    return;
  }
  gmailSending = true;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const filename = `camtech_encrypted_backup_${today}.json`;
    const backupEnvelope = await SyncEngine.encryptBackupEnvelope(APP.db);
    const jsonB64 = utf8ToBase64(JSON.stringify(backupEnvelope, null, 2));
    const boundary = 'camtech_boundary_' + Date.now();
    const subject = '=?UTF-8?B?' + utf8ToBase64(`نسخة احتياطية تلقائية - CamTech (${today})`) + '?=';
    const summaryText = `نسخة احتياطية تلقائية من برنامج CamTech\nالتاريخ: ${new Date().toLocaleString('ar-EG')}\nالأصناف: ${(APP.db.items || []).length}\nالفواتير: ${(APP.db.invoices || []).length}`;

    const mime = [
      `To: ${email}`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      utf8ToBase64(summaryText),
      '',
      `--${boundary}`,
      `Content-Type: application/json; name="${filename}"`,
      `Content-Disposition: attachment; filename="${filename}"`,
      'Content-Transfer-Encoding: base64',
      '',
      jsonB64,
      `--${boundary}--`
    ].join('\r\n');

    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + gmailAccessToken,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ raw: utf8ToBase64Url(mime) })
    });
    if (res.ok) {
      localStorage.removeItem(GMAIL_PENDING_KEY);
      localStorage.setItem(GMAIL_LAST_SENT_KEY, new Date().toISOString());
      if (typeof markExternalBackupDone === 'function') markExternalBackupDone();
      if (manual) showToast('تم إرسال النسخة الاحتياطية إلى Gmail بنجاح', 'success');
    } else {
      localStorage.setItem(GMAIL_PENDING_KEY, '1');
      if (res.status === 401) gmailAccessToken = '';
      if (manual) showToast('يرجى الضغط على ربط Gmail لتجديد الجلسة', 'error');
    }
  } catch (_) {
    localStorage.setItem(GMAIL_PENDING_KEY, '1');
  } finally {
    gmailSending = false;
  }
}

function setGmailAutoBackupConsent(enabled) {
  if (enabled) localStorage.setItem(GMAIL_AUTO_CONSENT_KEY, '1');
  else {
    localStorage.removeItem(GMAIL_AUTO_CONSENT_KEY);
    localStorage.removeItem(GMAIL_PENDING_KEY);
    if (gmailDebounceTimer) clearTimeout(gmailDebounceTimer);
  }
  showToast(enabled ? 'تم تفعيل النسخ التلقائي إلى Gmail بموافقتك' : 'تم إيقاف النسخ التلقائي إلى Gmail', 'info');
}

function queueGmailAutoBackup() {
  if (localStorage.getItem(GMAIL_AUTO_CONSENT_KEY) !== '1') return;
  if (!localStorage.getItem(GMAIL_EMAIL_KEY)) return;
  localStorage.setItem(GMAIL_PENDING_KEY, '1');
  if (gmailDebounceTimer) clearTimeout(gmailDebounceTimer);
  gmailDebounceTimer = setTimeout(() => {
    if (navigator.onLine) flushGmailAutoBackup(false);
  }, 15000);
}

window.addEventListener('online', () => {
  if (localStorage.getItem(GMAIL_PENDING_KEY) === '1' && localStorage.getItem(GMAIL_AUTO_CONSENT_KEY) === '1') {
    setTimeout(() => flushGmailAutoBackup(false), 3000);
  }
});
