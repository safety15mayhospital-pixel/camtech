'use strict';

function buildSvgDonut(entries, total) {
  const colors = ['#38BDF8', '#10B981', '#F59E0B', '#A855F7', '#EC4899'];
  const r = 36;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const slices = entries.map(([label, val], idx) => {
    const pct = total > 0 ? val / total : 0;
    const dash = pct * c;
    const seg = `<circle cx="46" cy="46" r="${r}" fill="transparent" stroke="${colors[idx % colors.length]}" stroke-width="11" stroke-dasharray="${dash.toFixed(2)} ${(c - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"/>`;
    offset += dash;
    return { seg, label, val, color: colors[idx % colors.length], pct: Math.round(pct * 100) };
  });

  return {
    svg: `<svg width="92" height="92" viewBox="0 0 92 92" style="transform:rotate(-90deg);flex-shrink:0;">
      <circle cx="46" cy="46" r="${r}" fill="transparent" stroke="rgba(148,163,184,0.16)" stroke-width="11"/>
      ${slices.map(s => s.seg).join('')}
    </svg>`,
    legend: slices
  };
}

// ============================================================================
// 1. لوحة التحكم (Dashboard)
// ============================================================================
APP.views.dashboard = function (el) {
  const db = APP.db;
  const totalSales = (db.invoices || []).filter(i => !i.returned).reduce((s, inv) => s + num(inv.total), 0);
  const totalProjectsValue = (db.projects || []).reduce((s, p) => s + num(p.contractTotal), 0);
  const totalProjectsPaid = (db.projects || []).reduce((s, p) => s + num(p.paidAmount), 0);
  const activeProjects = (db.projects || []).filter(p => p.stage !== 'تم التسليم والضمان');
  const openTickets = (db.maintenanceTickets || []).filter(t => t.status !== 'تم التسليم');
  const lowStock = (db.items || []).filter(i => num(i.stock) <= num(i.minStock));
  const totalCash = (db.accounts || []).reduce((s, a) => s + num(a.balance), 0);
  const customersDebt = (db.customers || []).reduce((s, c) => s + Math.max(0, num(c.balance)), 0);
  const suppliersDebt = (db.suppliers || []).reduce((s, sup) => s + Math.max(0, num(sup.balance)), 0);
  const maintRevenue = (db.maintenanceTickets || []).reduce((s, t) => s + num(t.paid), 0);

  const maxChart = Math.max(totalSales, totalProjectsValue, maintRevenue, 1000);
  const pct = (v) => Math.max(6, Math.round((v / maxChart) * 100));

  const catTotals = {};
  for (const it of db.items || []) {
    catTotals[it.category] = (catTotals[it.category] || 0) + num(it.stock) * num(it.buyPrice);
  }
  const catEntries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const totalInvVal = Object.values(catTotals).reduce((a, b) => a + b, 0) || 1;
  const donut = buildSvgDonut(catEntries, totalInvVal);

  el.innerHTML = `
    <div class="grid grid-4 mb-4">
      <div class="card kpi-card">
        <div>
          <div class="text-xs text-sub font-bold">إجمالي المبيعات</div>
          <div class="text-xl font-black mt-1 text-accent">${fmtMoney(totalSales)}</div>
          <div class="text-xs text-muted mt-1">${(db.invoices || []).length} فاتورة مسجلة</div>
        </div>
        <div class="kpi-icon" style="background:rgba(56,189,248,0.14);color:#38BDF8;">${icon('pos', 22)}</div>
      </div>

      <div class="card kpi-card">
        <div>
          <div class="text-xs text-sub font-bold">مشاريع التركيبات</div>
          <div class="text-xl font-black mt-1 text-green">${fmtMoney(totalProjectsValue)}</div>
          <div class="text-xs text-muted mt-1">${activeProjects.length} مشروع نشط • محصل ${fmtMoney(totalProjectsPaid)}</div>
        </div>
        <div class="kpi-icon" style="background:rgba(16,185,129,0.14);color:#10B981;">${icon('projects', 22)}</div>
      </div>

      <div class="card kpi-card">
        <div>
          <div class="text-xs text-sub font-bold">الصيانة والدعم</div>
          <div class="text-xl font-black mt-1 text-amber">${openTickets.length} تذكرة مفتوحة</div>
          <div class="text-xs text-muted mt-1">${(db.amcContracts || []).length} عقد صيانة سنوي نشط</div>
        </div>
        <div class="kpi-icon" style="background:rgba(245,158,11,0.14);color:#F59E0B;">${icon('maintenance', 22)}</div>
      </div>

      ${canAccess('finance') ? `
        <div class="card kpi-card">
          <div>
            <div class="text-xs text-sub font-bold">السيولة بالخزائن والبنك</div>
            <div class="text-xl font-black mt-1">${fmtMoney(totalCash)}</div>
            <div class="text-xs text-muted mt-1">لنا: ${fmtMoney(customersDebt)} | علينا: ${fmtMoney(suppliersDebt)}</div>
          </div>
          <div class="kpi-icon" style="background:rgba(168,85,247,0.15);color:#A855F7;">${icon('finance', 22)}</div>
        </div>
      ` : `
        <div class="card kpi-card">
          <div>
            <div class="text-xs text-sub font-bold">نواقص المخزون</div>
            <div class="text-xl font-black mt-1 ${lowStock.length ? 'text-red' : 'text-green'}">${lowStock.length} صنف</div>
            <div class="text-xs text-muted mt-1">إجمالي الأصناف: ${(db.items || []).length}</div>
          </div>
          <div class="kpi-icon" style="background:rgba(239,68,68,0.14);color:#EF4444;">${icon('inventory', 22)}</div>
        </div>
      `}
    </div>

    <div class="grid grid-2 mb-4">
      <div class="card card-pad">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-black text-base flex items-center gap-2">${icon('chart', 18)} توزيع الإيرادات والمخزون</h3>
          <span class="badge badge-blue">تحليل مباشر</span>
        </div>
        <div class="flex flex-col gap-3">
          <div>
            <div class="flex justify-between text-xs font-bold mb-1"><span>مبيعات المحل (كمبيوتر وأجهزة)</span><span>${fmtMoney(totalSales)}</span></div>
            <div style="height:10px;background:var(--bg-elevated);border-radius:999px;overflow:hidden;">
              <div style="width:${pct(totalSales)}%;height:100%;background:linear-gradient(90deg,#0284C7,#38BDF8);border-radius:999px;"></div>
            </div>
          </div>
          <div>
            <div class="flex justify-between text-xs font-bold mb-1"><span>عقود التوريد والتركيب (كاميرات وتيار خفيف)</span><span>${fmtMoney(totalProjectsValue)}</span></div>
            <div style="height:10px;background:var(--bg-elevated);border-radius:999px;overflow:hidden;">
              <div style="width:${pct(totalProjectsValue)}%;height:100%;background:linear-gradient(90deg,#059669,#34D399);border-radius:999px;"></div>
            </div>
          </div>
          <div>
            <div class="flex justify-between text-xs font-bold mb-1"><span>إيرادات الصيانة والزيارات</span><span>${fmtMoney(maintRevenue)}</span></div>
            <div style="height:10px;background:var(--bg-elevated);border-radius:999px;overflow:hidden;">
              <div style="width:${pct(maintRevenue)}%;height:100%;background:linear-gradient(90deg,#D97706,#FBBF24);border-radius:999px;"></div>
            </div>
          </div>
        </div>

        <div class="mt-4 pt-3" style="border-top:1px solid var(--border-soft);">
          <div class="text-xs font-bold text-sub mb-2">توزيع قيمة المخزون حسب القسم (${isAdmin() ? fmtMoney(totalInvVal) : 'النسب المئوية'})</div>
          <div class="flex items-center gap-4">
            ${donut.svg}
            <div class="flex flex-col gap-1" style="flex:1;">
              ${donut.legend.map(s => `
                <div class="flex items-center justify-between text-xs">
                  <span class="flex items-center gap-2"><span style="width:8px;height:8px;border-radius:99px;background:${s.color};display:inline-block;"></span>${esc(s.label)}</span>
                  <span class="font-bold">${isAdmin() ? `${fmtMoney(s.val)} (${s.pct}%)` : `${s.pct}%`}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="card card-pad">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-black text-base flex items-center gap-2">${icon('alert', 18)} تنبيهات هامة وإجراءات سريعة</h3>
          <div class="flex gap-2">
            ${canAccess('pos') ? `<button class="btn btn-primary btn-sm" onclick="navigateTo('pos')">${icon('plus', 14)} فاتورة</button>` : ''}
            ${canAccess('calculator') ? `<button class="btn btn-ghost btn-sm" onclick="navigateTo('calculator')">${icon('calculator', 14)} حاسبة CCTV</button>` : ''}
          </div>
        </div>

        <div class="flex flex-col gap-2">
          ${lowStock.length ? `
            <div class="elevated p-3" style="border-right:3px solid #EF4444;">
              <div class="flex items-center justify-between">
                <span class="font-bold text-sm text-red flex items-center gap-1">${icon('alert', 15)} نواقص المخزون (${lowStock.length} أصناف)</span>
                <button class="btn btn-ghost btn-sm" onclick="navigateTo('inventory')">عرض المخزن</button>
              </div>
              <div class="text-xs text-sub mt-1">${lowStock.slice(0, 4).map(i => `${esc(i.name)} (${i.stock})`).join(' • ')}</div>
            </div>
          ` : `<div class="elevated p-3 text-xs text-green font-bold flex items-center gap-2">${icon('check', 15)} جميع أصناف المخزون فوق الحد الأدنى</div>`}

          ${openTickets.length ? `
            <div class="elevated p-3" style="border-right:3px solid #F59E0B;">
              <div class="flex items-center justify-between">
                <span class="font-bold text-sm text-amber flex items-center gap-1">${icon('maintenance', 15)} أجهزة وتذاكر صيانة قيد المتابعة (${openTickets.length})</span>
                <button class="btn btn-ghost btn-sm" onclick="navigateTo('maintenance')">فتح الصيانة</button>
              </div>
              <div class="text-xs text-sub mt-1">${openTickets.slice(0, 3).map(t => `${esc(t.ticketNo)}: ${esc(t.deviceType)} (${esc(t.status)})`).join(' • ')}</div>
            </div>
          ` : ''}

          ${activeProjects.length ? `
            <div class="elevated p-3" style="border-right:3px solid #38BDF8;">
              <div class="flex items-center justify-between">
                <span class="font-bold text-sm text-accent flex items-center gap-1">${icon('projects', 15)} مواقع ومشاريع قيد التركيب (${activeProjects.length})</span>
                <button class="btn btn-ghost btn-sm" onclick="navigateTo('projects')">متابعة المشاريع</button>
              </div>
              <div class="text-xs text-sub mt-1">${activeProjects.slice(0, 2).map(p => `${esc(p.title)} — [${esc(p.stage)}]`).join('<br>')}</div>
            </div>
          ` : ''}
        </div>
      </div>
    </div>

    <div class="grid grid-2">
      <div class="card card-pad">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-black text-base">آخر الفواتير</h3>
          ${canAccess('invoices') ? `<button class="btn btn-ghost btn-sm" onclick="navigateTo('invoices')">كل الفواتير</button>` : ''}
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>رقم الفاتورة</th><th>العميل</th><th>الإجمالي</th><th>الحالة</th></tr></thead>
            <tbody>
              ${(db.invoices || []).slice(0, 5).map(inv => `
                <tr>
                  <td class="font-bold">${esc(inv.number)}</td>
                  <td>${esc(inv.customerName)}</td>
                  <td class="font-bold">${fmtMoney(inv.total)}</td>
                  <td>${num(inv.remaining) > 0 ? `<span class="badge badge-amber">متبقي ${fmtMoney(inv.remaining)}</span>` : `<span class="badge badge-green">خالص</span>`}</td>
                </tr>
              `).join('') || '<tr><td colspan="4" class="text-muted">لا توجد فواتير بعد</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card card-pad">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-black text-base">مشاريع التركيبات الحالية</h3>
          ${canAccess('projects') ? `<button class="btn btn-ghost btn-sm" onclick="navigateTo('projects')">إدارة المشاريع</button>` : ''}
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>المشروع</th><th>المرحلة</th><th>الفني</th><th>المتبقي</th></tr></thead>
            <tbody>
              ${(db.projects || []).slice(0, 5).map(p => `
                <tr>
                  <td><div class="font-bold">${esc(p.code)}</div><div class="text-xs text-muted">${esc(p.customerName)}</div></td>
                  <td><span class="badge badge-blue">${esc(p.stage)}</span></td>
                  <td class="text-xs">${esc(p.technicianName || '-')}</td>
                  <td class="font-bold">${fmtMoney(num(p.contractTotal) - num(p.paidAmount))}</td>
                </tr>
              `).join('') || '<tr><td colspan="4" class="text-muted">لا توجد مشاريع</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
};

// ============================================================================
// 2. نقطة البيع السريعة (POS)
// ============================================================================
APP.views.pos = function (el) {
  const db = APP.db;
  const st = APP.posState;
  const categories = ['الكل', ...(db.categories || [])];
  const q = (st.search || '').trim().toLowerCase();

  const filteredItems = (db.items || []).filter(it => {
    const catMatch = st.category === 'الكل' || it.category === st.category;
    const textMatch = !q || (it.name + ' ' + it.code + ' ' + (it.notes || '')).toLowerCase().includes(q);
    return catMatch && textMatch;
  });

  el.innerHTML = `
    <div class="pos-grid">
      <div class="card card-pad">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div style="flex:1;min-width:min(210px,100%);">
            <input id="pos-search-box" type="text" value="${esc(st.search)}" placeholder="ابحث بالاسم أو الكود أو امسح الباركود + Enter (F2)" oninput="APP.posState.search=this.value; refreshPosCatalog()" onkeydown="if(event.key==='Enter') handlePosBarcodeEnter(this.value)">
          </div>
          <div class="flex flex-wrap gap-2">
            <select style="width:auto;" onchange="APP.posState.priceTier=this.value; refreshPosCatalog()">
              <option value="sell" ${st.priceTier === 'sell' ? 'selected' : ''}>سعر قطاعي</option>
              <option value="wholesale" ${st.priceTier === 'wholesale' ? 'selected' : ''}>سعر جملة / تجاري</option>
            </select>
            <button class="btn btn-ghost btn-sm" onclick="openPosBundleModal()">${icon('bundle', 15)} إضافة باكدج/تجميعة</button>
            <button id="pos-mobile-jump-btn" class="mobile-only btn btn-primary btn-sm" onclick="document.getElementById('pos-cart-panel')?.scrollIntoView({behavior:'smooth'})">${icon('pos', 14)} السلة (${APP.posCart.length})</button>
          </div>
        </div>

        <div id="pos-category-tabs" class="flex flex-wrap gap-1 mb-3">
          ${categories.map(cat => `
            <button class="tab-btn ${st.category === cat ? 'active' : ''}" onclick="setPosCategory(${jsArg(cat)}, this)">${esc(cat)}</button>
          `).join('')}
        </div>

        <div id="pos-catalog-grid" class="grid grid-3 pos-catalog-grid" style="max-height:64vh;overflow-y:auto;padding-left:4px;">
          ${renderPosCatalogCards(filteredItems, st.priceTier)}
        </div>
      </div>

      <div id="pos-cart-panel" class="card card-pad"></div>
    </div>
  `;
  renderPosCartOnly();
};

window.setPosCategory = function (cat, btnEl) {
  APP.posState.category = cat;
  document.querySelectorAll('#pos-category-tabs .tab-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  refreshPosCatalog();
};

window.renderPosCartOnly = function () {
  const panel = document.getElementById('pos-cart-panel');
  if (!panel) return;
  const db = APP.db;
  const st = APP.posState;
  const subtotal = APP.posCart.reduce((s, row) => s + num(row.qty) * num(row.price), 0);
  const discount = num(st.discount);
  const afterDisc = Math.max(0, subtotal - discount);
  const taxAmount = Math.round((afterDisc * num(st.taxRate)) / 100);
  const grandTotal = afterDisc + taxAmount;
  const paidNum = st.paid === '' ? (st.paymentMethod === 'آجل' ? 0 : grandTotal) : num(st.paid);
  const remaining = Math.max(0, grandTotal - paidNum);

  const jumpBtn = document.getElementById('pos-mobile-jump-btn');
  if (jumpBtn) {
    const qtyCount = APP.posCart.reduce((s, r) => s + num(r.qty), 0);
    jumpBtn.innerHTML = `${icon('pos', 14)} السلة (${qtyCount}) • ${fmtMoney(grandTotal)}`;
  }

  panel.innerHTML = `
    <div class="flex items-center justify-between mb-3">
      <h3 class="font-black text-base flex items-center gap-2">${icon('invoices', 18)} فاتورة المبيعات الحالية</h3>
      <button class="btn btn-danger btn-sm" onclick="APP.posCart=[]; APP.posState.paid=''; APP.posState.discount=0; APP.posState.taxRate=0; APP.posState.notes=''; renderPosCartOnly()">${icon('trash', 14)} تفريغ</button>
    </div>

    <div class="grid grid-2 gap-2 mb-3">
      <div>
        <label class="field-label">العميل</label>
        <div class="flex gap-1">
          <select onchange="APP.posState.customerId=this.value">
            ${(db.customers || []).map(c => `<option value="${esc(c.id)}" ${st.customerId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
          <button class="btn btn-ghost btn-sm" onclick="openQuickCustomerModal()" title="إضافة عميل">${icon('plus', 15)}</button>
        </div>
      </div>
      <div>
        <label class="field-label">طريقة الدفع</label>
        <select onchange="APP.posState.paymentMethod=this.value; if(this.value==='آجل') APP.posState.paid=0; else APP.posState.paid=''; renderPosCartOnly()">
          ${['نقدي', 'تحويل بنكي', 'إنستاباي / محفظة', 'آجل'].map(m => `<option ${st.paymentMethod === m ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="table-wrap mb-3" style="max-height:280px;overflow-y:auto;">
      <table class="data-table">
        <thead>
          <tr><th>الصنف</th><th style="width:70px;">الكمية</th><th style="width:92px;">السعر</th><th>السيريال/الضمان</th><th></th></tr>
        </thead>
        <tbody>
          ${APP.posCart.map((row, idx) => `
            <tr>
              <td>
                <div class="font-bold text-xs">${esc(row.name)}</div>
                <div class="text-xs text-muted">الإجمالي: ${fmtMoney(num(row.qty) * num(row.price))}</div>
              </td>
              <td><input type="number" min="1" value="${row.qty}" style="padding:4px 6px;" onchange="updateCartQty(${idx}, this.value)"></td>
              <td><input type="number" min="0" value="${row.price}" style="padding:4px 6px;" onchange="APP.posCart[${idx}].price=num(this.value); renderPosCartOnly()"></td>
              <td>
                <button class="btn btn-ghost btn-sm" onclick="openCartSerialModal(${idx})">
                  ${row.serials && row.serials.length ? `${icon('tag', 13)} (${row.serials.length})` : (row.trackSerial ? `${icon('alert', 13)} سيريال` : `${icon('shield', 13)} ضمان`)}
                </button>
              </td>
              <td><button class="btn btn-danger btn-sm" onclick="APP.posCart.splice(${idx},1); renderPosCartOnly()">${icon('close', 13)}</button></td>
            </tr>
          `).join('') || '<tr><td colspan="5" class="text-muted text-center p-4">اضغط على أي صنف من اليمين لإضافته للفاتورة</td></tr>'}
        </tbody>
      </table>
    </div>

    <div class="elevated p-3 flex flex-col gap-2 mb-3">
      <div class="grid grid-3 gap-2">
        <div>
          <label class="field-label">خصم (${esc(db.settings.currency)})</label>
          <input type="number" min="0" value="${st.discount}" oninput="APP.posState.discount=num(this.value); updatePosTotalsDom()">
        </div>
        <div>
          <label class="field-label">ضريبة %</label>
          <input type="number" min="0" max="100" value="${st.taxRate}" oninput="APP.posState.taxRate=num(this.value); updatePosTotalsDom()">
        </div>
        <div>
          <label class="field-label">الخزينة المستلمة</label>
          <select onchange="APP.posState.accountId=this.value">
            ${(db.accounts || []).map(a => `<option value="${esc(a.id)}" ${st.accountId === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="grid grid-2 gap-2">
        <div>
          <label class="field-label">المدفوع فعلياً</label>
          <input id="pos-paid-input" type="number" min="0" value="${st.paid === '' ? (st.paymentMethod === 'آجل' ? 0 : grandTotal) : st.paid}" oninput="APP.posState.paid=this.value; updatePosTotalsDom()">
        </div>
        <div>
          <label class="field-label">ملاحظات الفاتورة</label>
          <input type="text" value="${esc(st.notes)}" placeholder="مثال: شامل البرمجة على الموبايل" oninput="APP.posState.notes=this.value">
        </div>
      </div>

      <div class="flex justify-between items-center pt-2" style="border-top:1px solid var(--border-soft);">
        <div>
          <div class="text-xs text-sub">الإجمالي الصافي</div>
          <div id="pos-grand-total" class="text-2xl font-black text-accent">${fmtMoney(grandTotal)}</div>
        </div>
        <div style="text-align:left;">
          <div class="text-xs text-sub">المتبقي (آجل)</div>
          <div id="pos-remaining-total" class="text-base font-black ${remaining > 0 ? 'text-amber' : 'text-green'}">${fmtMoney(remaining)}</div>
        </div>
      </div>
    </div>

    <div class="grid grid-2 gap-2">
      <button class="btn btn-success btn-lg" onclick="finalizePosInvoice('a4')">${icon('save', 16)} حفظ وطباعة A4 <span class="kbd-hint">F4</span></button>
      <button class="btn btn-primary btn-lg" onclick="finalizePosInvoice('thermal')">${icon('printer', 16)} حفظ وبون حراري</button>
    </div>
  `;
};

function renderPosCatalogCards(items, tier) {
  if (!items.length) return `<div class="text-muted p-4">لا توجد أصناف مطابقة</div>`;
  return items.map(it => {
    const price = tier === 'wholesale' && num(it.wholesalePrice) > 0 ? it.wholesalePrice : it.sellPrice;
    const out = num(it.stock) <= 0;
    return `
      <div class="pos-item-card ${out ? 'out-stock' : ''}" onclick="addToPosCart(${jsArg(it.id)})">
        <div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-xs text-muted">${esc(it.code)}</span>
            <span class="badge ${out ? 'badge-red' : num(it.stock) <= num(it.minStock) ? 'badge-amber' : 'badge-green'}">متاح: ${it.stock}</span>
          </div>
          <div class="font-bold text-xs mt-1">${esc(it.name)}</div>
        </div>
        <div class="flex items-center justify-between pt-1">
          <span class="font-black text-sm text-accent">${fmtMoney(price)}</span>
          ${it.warrantyMonths ? `<span class="text-xs text-muted">ضمان ${it.warrantyMonths}ش</span>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

window.refreshPosCatalog = function () {
  const grid = document.getElementById('pos-catalog-grid');
  if (!grid) return;
  const q = (APP.posState.search || '').trim().toLowerCase();
  const filtered = (APP.db.items || []).filter(it => {
    const catMatch = APP.posState.category === 'الكل' || it.category === APP.posState.category;
    const textMatch = !q || (it.name + ' ' + it.code + ' ' + (it.notes || '')).toLowerCase().includes(q);
    return catMatch && textMatch;
  });
  grid.innerHTML = renderPosCatalogCards(filtered, APP.posState.priceTier);
};

window.handlePosBarcodeEnter = function (val) {
  const q = String(val || '').trim().toLowerCase();
  if (!q) return;
  const exact = (APP.db.items || []).find(i => i.code.toLowerCase() === q);
  if (exact) {
    addToPosCart(exact.id);
    APP.posState.search = '';
    const box = document.getElementById('pos-search-box');
    if (box) box.value = '';
    refreshPosCatalog();
  }
};

window.addToPosCart = function (itemId) {
  const item = (APP.db.items || []).find(i => i.id === itemId);
  if (!item) return;
  const tier = APP.posState.priceTier;
  const price = tier === 'wholesale' && num(item.wholesalePrice) > 0 ? num(item.wholesalePrice) : num(item.sellPrice);
  const existing = APP.posCart.find(c => c.itemId === itemId);
  if (existing) {
    if (num(existing.qty) + 1 > num(item.stock)) {
      showToast(`الكمية المتاحة في المخزن من (${item.name}) هي ${item.stock} فقط`, 'warn');
    }
    existing.qty = num(existing.qty) + 1;
  } else {
    if (num(item.stock) <= 0) {
      showToast(`تنبيه: رصيد (${item.name}) صفر في المخزن`, 'warn');
    }
    APP.posCart.push({
      itemId: item.id,
      name: item.name,
      qty: 1,
      price,
      cost: num(item.buyPrice),
      warrantyMonths: num(item.warrantyMonths),
      trackSerial: Boolean(item.trackSerial),
      serials: []
    });
  }
  renderPosCartOnly();
};

window.updateCartQty = function (idx, val) {
  APP.posCart[idx].qty = Math.max(1, num(val));
  renderPosCartOnly();
};

window.updatePosTotalsDom = function () {
  const st = APP.posState;
  const subtotal = APP.posCart.reduce((s, r) => s + num(r.qty) * num(r.price), 0);
  const afterDisc = Math.max(0, subtotal - num(st.discount));
  const tax = Math.round((afterDisc * num(st.taxRate)) / 100);
  const grandTotal = afterDisc + tax;
  const paid = st.paid === '' ? (st.paymentMethod === 'آجل' ? 0 : grandTotal) : num(st.paid);
  const rem = Math.max(0, grandTotal - paid);
  const paidEl = document.getElementById('pos-paid-input');
  if (paidEl && st.paid === '' && document.activeElement !== paidEl) {
    paidEl.value = st.paymentMethod === 'آجل' ? 0 : grandTotal;
  }
  const gtEl = document.getElementById('pos-grand-total');
  const remEl = document.getElementById('pos-remaining-total');
  if (gtEl) gtEl.textContent = fmtMoney(grandTotal);
  if (remEl) {
    remEl.textContent = fmtMoney(rem);
    remEl.className = `text-base font-black ${rem > 0 ? 'text-amber' : 'text-green'}`;
  }
  const jumpBtn = document.getElementById('pos-mobile-jump-btn');
  if (jumpBtn) {
    const qtyCount = APP.posCart.reduce((s, r) => s + num(r.qty), 0);
    jumpBtn.innerHTML = `${icon('pos', 14)} السلة (${qtyCount}) • ${fmtMoney(grandTotal)}`;
  }
};

window.openCartSerialModal = function (idx) {
  const row = APP.posCart[idx];
  if (!row) return;
  const count = Math.max(1, num(row.qty));
  const existingSerials = row.serials || [];
  const fieldsHtml = Array.from({ length: count }, (_, i) => {
    const val = existingSerials[i] || '';
    return `
      <div class="serial-input-row">
        <span class="serial-index-badge">${i + 1}</span>
        <input type="text" class="cart-serial-field" data-sidx="${i}" data-item-id="${esc(row.itemId)}" value="${esc(val)}" placeholder="امسح السيريال بالباركود أو اكتبه ثم Enter..." oninput="checkSerialDuplicateField(this)" onkeydown="handleSerialFieldKey(event, ${i}, ${count})">
        <span class="serial-dup-hint text-xs"></span>
      </div>
    `;
  }).join('');

  openModal(`السيريال والضمان — ${row.name}`, `
    <div class="flex flex-col gap-3">
      <div>
        <label class="field-label">مدة الضمان (بالشهور)</label>
        <input id="cart-war-months" type="number" min="0" value="${num(row.warrantyMonths)}">
      </div>
      <div>
        <label class="field-label">أرقام السيريال (Serial Numbers) — عدد القطع: ${count} (اضغط Enter للانتقال التلقائي)</label>
        <div style="max-height:260px;overflow-y:auto;padding-left:4px;">${fieldsHtml}</div>
      </div>
    </div>
  `, `<button class="btn btn-primary" onclick="saveCartSerialModal(${idx})">${icon('check', 15)} حفظ السيريال والضمان</button>`);

  setTimeout(() => {
    const first = document.querySelector('.cart-serial-field');
    if (first) first.focus();
  }, 40);
};

window.handleSerialFieldKey = function (e, idx, total) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const next = document.querySelector(`.cart-serial-field[data-sidx="${idx + 1}"]`);
  if (next) {
    next.focus();
    next.select();
  }
};

window.checkSerialDuplicateField = function (inp) {
  const val = inp.value.trim().toLowerCase();
  const hint = inp.parentElement.querySelector('.serial-dup-hint');
  if (!hint) return;
  if (!val) { hint.innerHTML = ''; return; }
  const existing = (APP.db.serialRegistry || []).find(s => !s.returned && String(s.serial).trim().toLowerCase() === val);
  const allVals = Array.from(document.querySelectorAll('.cart-serial-field')).map(x => x.value.trim().toLowerCase()).filter(Boolean);
  const dupInModal = allVals.filter(v => v === val).length > 1;
  if (dupInModal) hint.innerHTML = `<span class="badge badge-red">مكرر في الإدخال</span>`;
  else if (existing && existing.status === 'in_stock' && existing.itemId === inp.dataset.itemId) hint.innerHTML = `<span class="badge badge-green">متاح بالمخزن</span>`;
  else if (existing && existing.status === 'in_stock') hint.innerHTML = `<span class="badge badge-amber">مسجل لصنف آخر</span>`;
  else if (existing) hint.innerHTML = `<span class="badge badge-amber">مباع / مسجل سابقاً</span>`;
  else hint.innerHTML = `<span class="text-green">${icon('check', 14)}</span>`;
};

window.saveCartSerialModal = function (idx) {
  const row = APP.posCart[idx];
  if (!row) return;
  const serials = Array.from(document.querySelectorAll('.cart-serial-field'))
    .map(el => el.value.trim()).filter(Boolean);
  const expected = Math.max(1, Math.round(num(row.qty)));
  if (serials.length !== expected) return showToast(`أدخل ${expected} سيريال بالضبط لهذا الصنف.`, 'error');
  const seen = new Set();
  for (const serial of serials) {
    const key = serial.toLowerCase();
    if (seen.has(key)) return showToast('يوجد سيريال مكرر في نفس الصنف: ' + serial, 'error');
    seen.add(key);
    const existing = (APP.db.serialRegistry || []).find(s => !s.returned && String(s.serial).trim().toLowerCase() === key);
    if (existing && (existing.status !== 'in_stock' || existing.itemId !== row.itemId)) {
      return showToast('السيريال ' + serial + ' غير متاح لهذا الصنف أو سبق بيعه.', 'error');
    }
  }
  row.warrantyMonths = num(document.getElementById('cart-war-months').value);
  row.serials = serials;
  closeModal();
  renderPosCartOnly();
};

window.openPosBundleModal = function () {
  const bundles = APP.db.bundles || [];
  openModal('إضافة باكدج كاميرات أو تجميعة كمبيوتر للفاتورة', `
    <div class="flex flex-col gap-2">
      ${bundles.map(b => {
        const compSum = b.components.reduce((s, c) => {
          const it = APP.db.items.find(x => x.id === c.itemId);
          return s + (it ? num(it.sellPrice) * num(c.qty) : 0);
        }, 0);
        const total = compSum + num(b.installFee) - num(b.discount);
        return `
          <div class="elevated p-3 flex items-center justify-between gap-3">
            <div>
              <div class="font-bold">${esc(b.name)}</div>
              <div class="text-xs text-sub mt-1">يشمل ${b.components.length} مكونات + تركيب ${fmtMoney(b.installFee)} (خصم باكدج ${fmtMoney(b.discount)})</div>
              <div class="text-sm font-black text-accent mt-1">السعر الإجمالي: ${fmtMoney(total)}</div>
            </div>
            <button class="btn btn-primary btn-sm" onclick="addBundleToCart('${esc(b.id)}')">إضافة للفاتورة</button>
          </div>
        `;
      }).join('') || '<div class="text-muted">لا توجد باكدجات مسجلة</div>'}
    </div>
  `);
};

window.addBundleToCart = function (bundleId) {
  const b = (APP.db.bundles || []).find(x => x.id === bundleId);
  if (!b) return;
  for (const c of b.components) {
    const it = APP.db.items.find(x => x.id === c.itemId);
    if (!it) continue;
    const ex = APP.posCart.find(r => r.itemId === it.id);
    if (ex) ex.qty += num(c.qty);
    else APP.posCart.push({
      itemId: it.id, name: it.name, qty: num(c.qty), price: num(it.sellPrice),
      cost: num(it.buyPrice), warrantyMonths: num(it.warrantyMonths), trackSerial: Boolean(it.trackSerial), serials: []
    });
  }
  if (num(b.installFee) > 0) {
    APP.posCart.push({
      itemId: 'SRV-INST', name: `تركيب وبرمجة (${b.name})`, qty: 1,
      price: num(b.installFee), cost: 0, warrantyMonths: 0, trackSerial: false, serials: []
    });
  }
  APP.posState.discount = num(APP.posState.discount) + num(b.discount);
  closeModal();
  if (APP.currentView === 'pos') renderPosCartOnly();
  showToast('تم إضافة مكونات الباكدج للفاتورة', 'success');
};

window.openQuickCustomerModal = function () {
  openModal('إضافة عميل جديد سريع', `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">اسم العميل / الشركة</label><input id="qc-name" type="text"></div>
      <div><label class="field-label">رقم الهاتف</label><input id="qc-phone" type="text"></div>
      <div><label class="field-label">النوع</label><select id="qc-type"><option>فرد</option><option>شركة</option><option>تجاري</option><option>مصنع</option></select></div>
      <div><label class="field-label">العنوان</label><input id="qc-addr" type="text"></div>
    </div>
  `, `<button class="btn btn-primary" onclick="saveQuickCustomer()">حفظ واختيار العميل</button>`);
};

window.saveQuickCustomer = function () {
  const name = document.getElementById('qc-name').value.trim();
  if (!name) return showToast('أدخل اسم العميل', 'error');
  const cust = {
    id: uid('CUST'),
    name,
    phone: document.getElementById('qc-phone').value.trim(),
    type: document.getElementById('qc-type').value,
    address: document.getElementById('qc-addr').value.trim(),
    balance: 0,
    notes: ''
  };
  APP.db.customers.push(cust);
  APP.posState.customerId = cust.id;
  saveDb();
  closeModal();
  renderPosCartOnly();
  showToast('تمت إضافة العميل', 'success');
};

window.finalizePosInvoice = function (printMode) {
  if (!APP.posCart.length) return showToast('الفاتورة فارغة! أضف أصناف أولاً.', 'error');
  const db = APP.db;
  const st = APP.posState;
  const cust = (db.customers || []).find(c => c.id === st.customerId) || (db.customers || [])[0] || { id: 'CUST-00', name: 'عميل نقدي', phone: '', balance: 0 };

  const subtotal = APP.posCart.reduce((s, r) => s + num(r.qty) * num(r.price), 0);
  const discount = num(st.discount);
  const afterDisc = Math.max(0, subtotal - discount);
  const taxRate = num(st.taxRate);
  const taxAmount = Math.round((afterDisc * taxRate) / 100);
  const total = afterDisc + taxAmount;
  const paid = st.paid === '' ? (st.paymentMethod === 'آجل' ? 0 : total) : Math.min(total, Math.max(0, num(st.paid)));
  const remaining = Math.max(0, total - paid);

  const invNo = nextDocNumber(db.invoices, 'number', 'INV-', 1001, 0, true);
  const invoiceId = uid('INV');
  const nowIso = new Date().toISOString();
  const soldYmd = nowIso.slice(0, 10);
  db.serialRegistry = Array.isArray(db.serialRegistry) ? db.serialRegistry : [];
  const invoiceSerials = new Set();
  for (const row of APP.posCart) {
    const invItem = db.items.find(i => i.id === row.itemId);
    if (invItem && invItem.trackSerial) {
      const required = Math.max(1, Math.round(num(row.qty)));
      if ((row.serials || []).length !== required) return showToast(`الصنف "${row.name}" يحتاج ${required} سيريال قبل إتمام البيع.`, 'error');
    }
    for (const sr of (row.serials || [])) {
      const serialKey = String(sr || '').trim().toLowerCase();
      if (!serialKey) return showToast('يوجد سيريال فارغ؛ راجع بيانات الصنف قبل إتمام البيع.', 'error');
      if (invoiceSerials.has(serialKey)) {
        return showToast('السيريال ' + sr + ' مكرر داخل نفس الفاتورة، ولا يمكن بيع الجهاز مرتين.', 'error');
      }
      invoiceSerials.add(serialKey);
      const existing = db.serialRegistry.find(x => !x.returned && String(x.serial).trim().toLowerCase() === serialKey);
      if (existing && (existing.status !== 'in_stock' || existing.itemId !== row.itemId)) {
        return showToast('السيريال ' + sr + ' غير متاح بالمخزن أو مرتبط بصنف آخر.', 'error');
      }
    }
  }
  let totalCost = 0;

  for (const row of APP.posCart) {
    totalCost += num(row.qty) * num(row.cost);
    const invItem = db.items.find(i => i.id === row.itemId);
    if (invItem) invItem.stock = num(invItem.stock) - num(row.qty);
    for (const sr of (row.serials || [])) {
      const warrantyMonths = num(row.warrantyMonths);
      const serialRecord = db.serialRegistry.find(x => !x.returned && String(x.serial).trim().toLowerCase() === String(sr).trim().toLowerCase());
      const saleData = {
        itemId: row.itemId, itemName: row.name, status: 'sold',
        invoiceNo: invNo, soldInvoiceId: invoiceId, soldInvoiceNo: invNo,
        customerName: cust.name, customerId: cust.id, soldDate: soldYmd,
        warrantyMonths, warrantyStart: soldYmd,
        warrantyEnd: warrantyMonths > 0 ? addMonthsYmd(soldYmd, warrantyMonths) : 'بدون ضمان'
      };
      if (serialRecord) Object.assign(serialRecord, saleData);
      else db.serialRegistry.unshift({ serial: sr, ...saleData });
    }
  }

  if (remaining > 0 && cust.id !== 'CUST-00') {
    cust.balance = num(cust.balance) + remaining;
  }
  if (paid > 0) {
    recordTreasuryTx('in', st.accountId, paid, 'مبيعات فواتير', invNo, `فاتورة ${cust.name}`);
  }

  const invoice = {
    id: invoiceId,
    number: invNo,
    date: nowIso,
    customerId: cust.id,
    customerName: cust.name,
    customerPhone: cust.phone || '',
    paymentMethod: st.paymentMethod,
    accountId: st.accountId,
    items: JSON.parse(JSON.stringify(APP.posCart)),
    subtotal,
    discount,
    taxRate,
    taxAmount,
    total,
    paid,
    remaining,
    totalCost,
    notes: st.notes
  };

  db.invoices.unshift(invoice);
  APP.posCart = [];
  APP.posState.discount = 0;
  APP.posState.paid = '';
  APP.posState.notes = '';
  saveDb(true);
  refreshPosCatalog();
  renderPosCartOnly();
  showToast(`تم حفظ الفاتورة ${invNo} بنجاح!`, 'success');
  printInvoiceDoc(invoice, printMode === 'thermal');
};

window.printInvoiceDoc = function (inv, thermal = false) {
  const s = APP.db.settings;
  if (thermal) {
    printHtmlDocument(`
      <div style="text-align:center;border-bottom:1px dashed #000;padding-bottom:6px;margin-bottom:6px;">
        <div style="font-weight:900;font-size:14px;">${esc(s.companyName)}</div>
        <div style="font-size:10px;">${esc(s.phone)}</div>
        <div style="font-size:10px;">${esc(s.address)}</div>
      </div>
      <div style="font-size:11px;margin-bottom:6px;">
        <div><strong>فاتورة:</strong> ${esc(inv.number)} | <strong>تاريخ:</strong> ${fmtDate(inv.date)}</div>
        <div><strong>العميل:</strong> ${esc(inv.customerName)}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:10.5px;">
        <thead><tr style="border-bottom:1px solid #000;"><th style="text-align:right;">الصنف</th><th>ك</th><th>سعر</th></tr></thead>
        <tbody>
          ${inv.items.map(it => `
            <tr style="border-bottom:1px dotted #ccc;">
              <td>${esc(it.name)}${it.serials && it.serials.length ? `<br><small style="display:block;direction:ltr;text-align:left;word-break:break-all;">السيريال:<br>${it.serials.map(sn => esc(sn)).join('<br>')}</small>` : ''}</td>
              <td style="text-align:center;">${it.qty}</td>
              <td style="text-align:left;">${num(it.qty) * num(it.price)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div style="border-top:1px dashed #000;margin-top:6px;padding-top:6px;font-size:11px;">
        <div>الإجمالي: <strong>${fmtMoney(inv.total)}</strong></div>
        <div>المدفوع: ${fmtMoney(inv.paid)} | المتبقي: ${fmtMoney(inv.remaining)}</div>
      </div>
      <div style="text-align:center;margin-top:8px;font-size:10px;">شكراً لتعاملكم معنا • يرجى الاحتفاظ بالبون للضمان</div>
    `, true);
    return;
  }

  printHtmlDocument(`
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0284C7;padding-bottom:10px;">
      <div>
        <div style="font-size:20px;font-weight:900;color:#0369A1;">${esc(s.companyName)}</div>
        <div style="font-size:11.5px;color:#475569;">${esc(s.tagline)}</div>
        <div style="font-size:11.5px;margin-top:3px;">هاتف: ${esc(s.phone)} | العنوان: ${esc(s.address)}</div>
      </div>
      <div style="text-align:left;">
        <div style="font-size:17px;font-weight:900;">فاتورة مبيعات وضمان</div>
        <div>رقم: <strong>${esc(inv.number)}</strong></div>
        <div>التاريخ: ${fmtDate(inv.date)}</div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:10px;background:#F8FAFC;padding:8px 12px;border:1px solid #CBD5E1;border-radius:6px;">
      <div><strong>العميل:</strong> ${esc(inv.customerName)} (${esc(inv.customerPhone || '-')})</div>
      <div><strong>طريقة الدفع:</strong> ${esc(inv.paymentMethod)}</div>
    </div>
    <table class="print-table">
      <thead><tr><th>#</th><th>الصنف / المواصفات</th><th>الكمية</th><th>السعر</th><th>الضمان</th><th>السيريال</th><th>الإجمالي</th></tr></thead>
      <tbody>
        ${inv.items.map((it, i) => `
          <tr>
            <td>${i + 1}</td>
            <td>${esc(it.name)}</td>
            <td>${it.qty}</td>
            <td>${fmtMoney(it.price)}</td>
            <td>${it.warrantyMonths ? it.warrantyMonths + ' شهر' : '-'}</td>
            <td style="font-size:10.5px;">${it.serials && it.serials.length ? it.serials.map(sn => esc(sn)).join('<br>') : '-'}</td>
            <td><strong>${fmtMoney(num(it.qty) * num(it.price))}</strong></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <div style="display:flex;justify-content:space-between;margin-top:14px;">
      <div style="width:58%;font-size:11px;white-space:pre-line;border:1px solid #CBD5E1;padding:8px;border-radius:6px;">
        <strong>شروط الضمان والاستبدال:</strong>\n${esc(s.invoiceTerms)}
      </div>
      <div style="width:38%;border:1px solid #CBD5E1;padding:10px;border-radius:6px;">
        <div style="display:flex;justify-content:space-between;"><span>المجموع الفرعي:</span><span>${fmtMoney(inv.subtotal)}</span></div>
        <div style="display:flex;justify-content:space-between;"><span>الخصم:</span><span>${fmtMoney(inv.discount)}</span></div>
        ${inv.taxAmount ? `<div style="display:flex;justify-content:space-between;"><span>الضريبة (${inv.taxRate}%):</span><span>${fmtMoney(inv.taxAmount)}</span></div>` : ''}
        <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:900;border-top:1px solid #CBD5E1;margin-top:5px;padding-top:5px;"><span>الصافي:</span><span>${fmtMoney(inv.total)}</span></div>
        <div style="display:flex;justify-content:space-between;"><span>المدفوع:</span><span>${fmtMoney(inv.paid)}</span></div>
        <div style="display:flex;justify-content:space-between;"><span>المتبقي:</span><span>${fmtMoney(inv.remaining)}</span></div>
      </div>
    </div>
  `, false);
};

// ============================================================================
// 3. سجل الفواتير وتتبع السيريال والضمان
// ============================================================================
APP.views.invoices = function (el) {
  const tab = APP._invTab || 'list';
  const db = APP.db;

  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div class="tabs-bar">
        <button class="tab-btn ${tab === 'list' ? 'active' : ''}" onclick="APP._invTab='list'; refreshCurrentView()">${icon('invoices', 15)} سجل الفواتير (${db.invoices.length})</button>
        <button class="tab-btn ${tab === 'serials' ? 'active' : ''}" onclick="APP._invTab='serials'; refreshCurrentView()">${icon('tag', 15)} تتبع السيريال والضمان (${db.serialRegistry.length})</button>
        <button class="tab-btn ${tab === 'lookup' ? 'active' : ''}" onclick="APP._invTab='lookup'; refreshCurrentView()">${icon('search', 15)} بحث وتتبع جهاز</button>
      </div>
      <div class="flex gap-2" style="min-width:min(260px,100%);flex:1;max-width:360px;">
        <input id="inv-search-input" type="text" value="${esc(APP._invQuery || '')}" placeholder="بحث برقم الفاتورة / العميل / السيريال..." oninput="APP._invQuery=this.value; renderInvoicesTableOnly()">
      </div>
    </div>
    <div class="card card-pad">
      <div class="table-wrap" id="invoices-table-wrap"></div>
    </div>
  `;
  renderInvoicesTableOnly();
};

window.renderInvoiceWorkspace = function (el, invoiceId) {
  const inv = (APP.db.invoices || []).find(item => item.id === invoiceId);
  if (!inv) {
    el.innerHTML = '<div class="card card-pad text-amber">الفاتورة غير موجودة أو تم حذفها.</div>';
    return;
  }
  const items = inv.items || [];
  const serials = (APP.db.serialRegistry || []).filter(item => item.invoiceNo === inv.number);
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div><h2 class="font-black text-lg">فاتورة رقم ${esc(inv.number)}</h2><div class="text-xs text-muted">${fmtDate(inv.date)} • ${esc(inv.customerName || '')}</div></div>
      <div class="flex flex-wrap gap-2">
        <button class="btn btn-ghost btn-sm" onclick="printInvoiceById('${esc(inv.id)}', false)">طباعة A4</button>
        <button class="btn btn-ghost btn-sm" onclick="printInvoiceById('${esc(inv.id)}', true)">طباعة 80mm</button>
        <button class="btn btn-whatsapp btn-sm" onclick="sendInvoiceWhatsApp('${esc(inv.id)}')">واتساب</button>
        ${num(inv.remaining) > 0 && !inv.returned ? `<button class="btn btn-success btn-sm" onclick="collectInvoiceDebt('${esc(inv.id)}')">تحصيل</button>` : ''}
        ${!inv.returned && isAdmin() ? `<button class="btn btn-danger btn-sm" onclick="returnInvoice('${esc(inv.id)}')">مرتجع</button>` : ''}
      </div>
    </div>
    <div class="grid grid-3 gap-2 mb-3">
      <div class="card card-pad"><div class="text-xs text-muted">الإجمالي</div><div class="text-xl font-black">${fmtMoney(inv.total)}</div></div>
      <div class="card card-pad"><div class="text-xs text-muted">المدفوع</div><div class="text-xl font-black text-green">${fmtMoney(inv.paid)}</div></div>
      <div class="card card-pad"><div class="text-xs text-muted">المتبقي</div><div class="text-xl font-black text-amber">${fmtMoney(inv.remaining)}</div></div>
    </div>
    <div class="card card-pad mb-3">
      <h3 class="font-black mb-2">بيانات العميل والدفع</h3>
      <div class="grid grid-2 gap-2 text-sm">
        <div>العميل: <strong>${esc(inv.customerName || '-')}</strong></div>
        <div>الهاتف: <strong>${esc(inv.customerPhone || '-')}</strong></div>
        <div>طريقة الدفع: <strong>${esc(inv.paymentMethod || '-')}</strong></div>
        <div>حالة الفاتورة: <strong>${inv.returned ? 'مرتجع' : 'سارية'}</strong></div>
      </div>
      ${inv.notes ? `<div class="text-xs text-muted mt-2">ملاحظات: ${esc(inv.notes)}</div>` : ''}
    </div>
    <div class="card card-pad mb-3">
      <h3 class="font-black mb-2">الأصناف</h3>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead>
        <tbody>${items.map(row => `<tr><td>${esc(row.name || row.itemName || '-')}</td><td>${num(row.qty)}</td><td>${fmtMoney(row.price)}</td><td>${fmtMoney(num(row.qty) * num(row.price))}</td></tr>`).join('') || '<tr><td colspan="4">لا توجد تفاصيل أصناف.</td></tr>'}</tbody>
      </table></div>
    </div>
    <div class="card card-pad">
      <h3 class="font-black mb-2">السيريالات والضمان المرتبطة</h3>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>السيريال</th><th>الصنف</th><th>الماركة / الموديل</th><th>الضمان حتى</th></tr></thead>
        <tbody>${serials.map(item => `<tr><td dir="ltr">${esc(item.serial)}</td><td>${esc(item.itemName || '-')}</td><td>${esc([item.manufacturer || item.brand, item.model].filter(Boolean).join(' • ') || '-')}</td><td>${esc(item.warrantyEnd || '-')}</td></tr>`).join('') || '<tr><td colspan="4">لا توجد سيريالات مرتبطة بهذه الفاتورة.</td></tr>'}</tbody>
      </table></div>
    </div>
  `;
};

window.renderInvoicesTableOnly = function () {
  const wrap = document.getElementById('invoices-table-wrap');
  if (!wrap) return;
  const tab = APP._invTab || 'list';
  const q = (APP._invQuery || '').trim().toLowerCase();
  const db = APP.db;

  if (tab === 'lookup') {
    wrap.innerHTML = `
      <div class="max-w-2xl mx-auto flex flex-col gap-3">
        <div>
          <label class="field-label">امسح أو اكتب الرقم التسلسلي (Serial Number)</label>
          <div class="flex gap-2">
            <input id="serial-lookup-input" type="text" dir="ltr" style="text-align:left;flex:1;" value="${esc(APP._serialLookupQuery || '')}" placeholder="Scan or enter serial number..." oninput="APP._serialLookupQuery=this.value" onkeydown="if(event.key==='Enter'){event.preventDefault();lookupSerialRecord()}">
            <button class="btn btn-primary" onclick="lookupSerialRecord()">${icon('search',14)} بحث</button>
          </div>
          <div class="text-xs text-muted mt-1">يتم البحث محليًا في السيريالات المسجلة على هذا الجهاز.</div>
        </div>
        <div id="serial-lookup-result"></div>
      </div>
    `;
    if (APP._serialLookupQuery) lookupSerialRecord();
  } else if (tab === 'list') {
    const filteredInv = (db.invoices || []).filter(inv =>
      !q || (inv.number + ' ' + inv.customerName + ' ' + (inv.customerPhone || '')).toLowerCase().includes(q)
    );
    wrap.innerHTML = `
      <table class="data-table">
        <thead><tr><th>رقم الفاتورة</th><th>التاريخ</th><th>العميل</th><th>الدفع</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th>إجراءات</th></tr></thead>
        <tbody>
          ${filteredInv.map(inv => `
            <tr>
              <td class="font-bold">${esc(inv.number)} ${inv.returned ? '<span class="badge badge-red">مرتجع</span>' : ''}</td>
              <td class="text-xs">${fmtDate(inv.date)}</td>
              <td><div class="font-bold">${esc(inv.customerName)}</div><div class="text-xs text-muted">${esc(inv.customerPhone)}</div></td>
              <td><span class="badge badge-slate">${esc(inv.paymentMethod)}</span></td>
              <td class="font-bold">${fmtMoney(inv.total)}</td>
              <td class="text-green font-bold">${fmtMoney(inv.paid)}</td>
              <td class="${num(inv.remaining) > 0 ? 'text-amber font-bold' : 'text-muted'}">${fmtMoney(inv.remaining)}</td>
              <td>
                <div class="flex flex-wrap gap-1">
                  <button class="btn btn-primary btn-sm" onclick="openInvoiceWorkspace('${esc(inv.id)}')">فتح</button>
                  <button class="btn btn-ghost btn-sm" onclick="printInvoiceById('${esc(inv.id)}', false)">${icon('printer', 13)} A4</button>
                  <button class="btn btn-ghost btn-sm" onclick="printInvoiceById('${esc(inv.id)}', true)">${icon('invoices', 13)} 80mm</button>
                  <button class="btn btn-whatsapp btn-sm" onclick="sendInvoiceWhatsApp('${esc(inv.id)}')" title="إرسال واتساب">${icon('whatsapp', 13)}</button>
                  ${num(inv.remaining) > 0 && !inv.returned ? `<button class="btn btn-success btn-sm" onclick="collectInvoiceDebt('${esc(inv.id)}')">تحصيل</button>` : ''}
                  ${!inv.returned && isAdmin() ? `<button class="btn btn-danger btn-sm" onclick="returnInvoice('${esc(inv.id)}')">مرتجع</button>` : ''}
                </div>
              </td>
            </tr>
          `).join('') || '<tr><td colspan="8" class="text-muted text-center p-4">لا توجد فواتير مطابقة</td></tr>'}
        </tbody>
      </table>
    `;
  } else {
    const filteredSerials = (db.serialRegistry || []).filter(s =>
      !q || (String(s.serial || '') + ' ' + String(s.itemName || '') + ' ' + String(s.customerName || '') + ' ' + String(s.invoiceNo || '') + ' ' + String(s.purchaseInvoiceNo || '') + ' ' + String(s.supplierName || '')).toLowerCase().includes(q)
    );
    wrap.innerHTML = `
      <table class="data-table">
        <thead><tr><th>السيريال (SN)</th><th>الصنف / الموديل</th><th>فاتورة الشراء</th><th>المورد</th><th>الحالة</th><th>فاتورة البيع</th><th>العميل</th><th>تاريخ البيع</th><th>نهاية الضمان</th></tr></thead>
        <tbody>
          ${filteredSerials.map(s => {
            const inStock = s.status === 'in_stock';
            const isReturned = Boolean(s.returned || s.status === 'returned' || s.warrantyEnd === 'مرتجع');
            const valid = !isReturned && !inStock && s.warrantyEnd !== 'بدون ضمان' && s.warrantyEnd >= todayYmd();
            const stateLabel = isReturned ? '<span class="badge badge-red">مرتجع</span>' : (inStock ? '<span class="badge badge-green">بالمخزن</span>' : (s.status === 'sold' || s.invoiceNo ? '<span class="badge badge-blue">مباع</span>' : '<span class="badge badge-slate">غير محدد</span>'));
            const warrantyLabel = inStock ? '<span class="badge badge-slate">يبدأ عند البيع</span>' : (isReturned ? '<span class="badge badge-red">مرتجع</span>' : (s.warrantyEnd === 'بدون ضمان' ? '<span class="badge badge-slate">بدون ضمان</span>' : (valid ? '<span class="badge badge-green">ساري</span>' : (s.warrantyEnd ? '<span class="badge badge-red">منتهي</span>' : '-'))));
            return `
              <tr>
                <td class="font-black text-accent">${esc(s.serial)}</td>
                <td><div class="font-bold">${esc(s.itemName)}</div><div class="text-xs text-muted">${esc([s.manufacturer || s.brand, s.model].filter(Boolean).join(' • '))}</div></td>
                <td class="text-xs">${esc(s.purchaseInvoiceNo || '-')}</td>
                <td class="text-xs">${esc(s.supplierName || '-')}</td>
                <td>${stateLabel}</td>
                <td class="font-bold">${esc(s.invoiceNo || '-')}</td>
                <td>${esc(s.customerName || '-')}</td>
                <td class="text-xs">${esc(s.soldDate || '-')}</td>
                <td><div class="text-xs">${esc(s.warrantyEnd || '-')}</div><div>${warrantyLabel}</div></td>
              </tr>
            `;
          }).join('') || '<tr><td colspan="9" class="text-muted text-center p-4">لا توجد سيريالات مطابقة</td></tr>'}
        </tbody>
      </table>
    `;
  }
};

window.lookupSerialRecord = function () {
  const input = document.getElementById('serial-lookup-input');
  const query = String(input ? input.value : APP._serialLookupQuery || '').trim();
  APP._serialLookupQuery = query;
  const result = document.getElementById('serial-lookup-result');
  if (!result) return;
  if (!query) {
    result.innerHTML = '<div class="text-muted text-center p-4">امسح السيريال أو اكتبه لعرض بيانات الجهاز.</div>';
    return;
  }
  const key = query.toLowerCase();
  const matches = (APP.db.serialRegistry || []).filter(x => String(x.serial || '').trim().toLowerCase() === key);
  if (!matches.length) {
    result.innerHTML = '<div class="card card-pad"><div class="font-bold text-amber">السيريال غير مسجل في قاعدة البيانات المحلية</div><div class="text-xs text-muted mt-1">يمكنك مراجعة فاتورة الشراء أو تسجيل الجهاز عند استلامه.</div></div>';
    return;
  }
  const s = matches[0];
  const serviceTickets = (APP.db.maintenanceTickets || [])
    .filter(t => String(t.serialNumber || '').trim().toLowerCase() === key)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const inStock = s.status === 'in_stock';
  const returned = Boolean(s.returned || s.status === 'returned' || s.warrantyEnd === 'مرتجع');
  const sold = s.status === 'sold' || Boolean(s.invoiceNo || s.soldInvoiceNo);
  const warrantyKnown = Boolean(s.warrantyEnd);
  const warrantyValid = sold && !returned && warrantyKnown && s.warrantyEnd !== 'بدون ضمان' && s.warrantyEnd >= todayYmd();
  const state = returned ? '<span class="badge badge-red">مرتجع</span>' : (inStock ? '<span class="badge badge-green">بالمخزن</span>' : (sold ? '<span class="badge badge-blue">مباع</span>' : '<span class="badge badge-slate">غير محدد</span>'));
  const warranty = inStock ? '<span class="badge badge-slate">يبدأ عند البيع</span>' : (returned ? '<span class="badge badge-red">مرتجع</span>' : (s.warrantyEnd === 'بدون ضمان' ? '<span class="badge badge-slate">بدون ضمان</span>' : (!warrantyKnown ? '<span class="badge badge-slate">غير مسجل</span>' : (warrantyValid ? '<span class="badge badge-green">ساري</span>' : '<span class="badge badge-red">منتهي</span>'))));
  const rows = [
    ['الشركة المصنعة', s.manufacturer || s.brand || '-'],
    ['الموديل', s.model || '-'],
    ['نوع الجهاز', s.deviceType || '-'],
    ['الصنف', s.itemName || '-'],
    ['حالة الجهاز', state],
    ['فاتورة الشراء', s.purchaseInvoiceNo || '-'],
    ['تاريخ الشراء', s.purchaseDate || '-'],
    ['المورد', s.supplierName || '-'],
    ['تكلفة الشراء', s.purchaseCost != null ? fmtMoney(s.purchaseCost) : '-'],
    ['مكان التخزين', s.stockLocation || 'غير محدد'],
    ['فاتورة البيع', s.soldInvoiceNo || s.invoiceNo || '-'],
    ['العميل', s.customerName || '-'],
    ['تاريخ البيع', s.soldDate || '-'],
    ['بداية الضمان', s.warrantyStart || 'عند البيع / غير مسجل'],
    ['نهاية الضمان', s.warrantyEnd || '-'],
    ['حالة الضمان', warranty]
  ];
  result.innerHTML = `
    <div class="card card-pad">
      <div class="flex flex-wrap justify-between items-center gap-2 mb-3">
        <div><div class="text-xs text-muted">نتيجة البحث عن السيريال</div><div class="font-black text-accent" dir="ltr">${esc(s.serial)}</div></div>
        ${state}
      </div>
      <div class="grid grid-2 gap-3">
        ${rows.map(([label,value]) => `
          <div style="padding:9px;border:1px solid var(--border-soft);border-radius:10px;min-width:0;">
            <div class="text-xs text-muted mb-1">${label}</div>
            <div class="font-bold text-sm break-words">${value === state || value === warranty ? value : esc(String(value))}</div>
          </div>
        `).join('')}
      </div>
      <div class="mt-4 pt-3" style="border-top:1px solid var(--border-soft);">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div class="font-black">سجل صيانة هذا الجهاز (${serviceTickets.length})</div>
          <button class="btn btn-primary btn-sm" onclick="openNewTicketModal(decodeURIComponent('${encodeURIComponent(s.serial)}'))">${icon('plus', 13)} فتح تذكرة صيانة</button>
        </div>
        ${serviceTickets.length ? serviceTickets.slice(0, 8).map(t => '<div class="flex flex-wrap items-center justify-between gap-2 py-2" style="border-top:1px solid var(--border-soft);"><div><div class="font-bold text-sm">' + esc(t.ticketNo) + ' — ' + esc(t.status || 'غير محدد') + '</div><div class="text-xs text-muted">' + esc(t.createdAt || '-') + ' • ' + esc(t.problem || 'بدون وصف للعطل') + '</div><div class="text-xs text-muted">الفني: ' + esc(t.technicianName || '-') + ' • التكلفة: ' + fmtMoney(t.totalCost) + '</div></div></div>').join('') : '<div class="text-xs text-muted py-2">لا توجد تذاكر صيانة سابقة لهذا السيريال.</div>'}
      </div>
      <div class="text-xs text-muted mt-3">مصدر البيانات: سجل المخزون المحلي. حالة الضمان محسوبة من التاريخ المسجل وليست تحققًا رسميًا من الشركة المصنعة.</div>
    </div>
  `;
};

window.sendInvoiceWhatsApp = function (id) {
  const inv = (APP.db.invoices || []).find(x => x.id === id);
  if (!inv) return;
  const company = (APP.db.settings && APP.db.settings.companyName) || 'الأمان تكنولوجي';
  const msg = `مرحباً ${inv.customerName}،\nإليكم تفاصيل الفاتورة رقم ${inv.number} من ${company}:\n- الإجمالي: ${fmtMoney(inv.total)}\n- المدفوع: ${fmtMoney(inv.paid)}\n- المتبقي: ${fmtMoney(inv.remaining)}\nشكراً لتعاملكم معنا.`;
  sendWhatsAppMessage(inv.customerPhone, msg);
};

window.printInvoiceById = function (id, thermal) {
  const inv = (APP.db.invoices || []).find(x => x.id === id);
  if (inv) printInvoiceDoc(inv, thermal);
};

window.collectInvoiceDebt = function (id) {
  const inv = (APP.db.invoices || []).find(x => x.id === id);
  if (!inv) return;
  openInputModal(
    `تحصيل فاتورة ${inv.number}`,
    `المبلغ المتبقي هو ${fmtMoney(inv.remaining)}. أدخل المبلغ المحصل:`,
    inv.remaining,
    (valStr) => {
      const amt = Math.min(num(inv.remaining), Math.max(0, num(valStr)));
      if (amt <= 0) return;
      inv.paid = num(inv.paid) + amt;
      inv.remaining = Math.max(0, num(inv.total) - num(inv.paid));
      const cust = (APP.db.customers || []).find(c => c.id === inv.customerId);
      if (cust) cust.balance = Math.max(0, num(cust.balance) - amt);
      recordTreasuryTx('in', inv.accountId || 'ACC-CASH', amt, 'تحصيل فواتير آجلة', inv.number, `تحصيل من ${inv.customerName}`);
      saveDb();
      refreshCurrentView();
      showToast('تم تحصيل الدفعة وتحديث الرصيد', 'success');
    }
  );
};

window.returnInvoice = function (id) {
  const inv = (APP.db.invoices || []).find(x => x.id === id);
  if (!inv || inv.returned) return;
  openConfirmModal(
    `تأكيد مرتجع الفاتورة ${inv.number}`,
    `هل أنت متأكد من عمل مرتجع كامل للفاتورة ${inv.number} وإعادة الأصناف للمخزن ورد المبلغ المدفوع (${fmtMoney(inv.paid)})؟`,
    () => {
      inv.returned = true;
      for (const row of inv.items) {
        const item = APP.db.items.find(i => i.id === row.itemId);
        if (item) item.stock = num(item.stock) + num(row.qty);
      }
      for (const sr of (APP.db.serialRegistry || [])) {
        if (sr.invoiceNo === inv.number) {
          sr.returned = true;
          sr.warrantyEnd = 'مرتجع';
        }
      }
      const cust = APP.db.customers.find(c => c.id === inv.customerId);
      if (cust && num(inv.remaining) > 0) cust.balance = Math.max(0, num(cust.balance) - num(inv.remaining));
      if (num(inv.paid) > 0) recordTreasuryTx('out', inv.accountId || 'ACC-CASH', inv.paid, 'مرتجع مبيعات', inv.number, `رد قيمة فاتورة ${inv.customerName}`);
      saveDb();
      refreshCurrentView();
      showToast('تم تنفيذ المرتجع وإعادة الأصناف للمخزن', 'success');
    },
    true
  );
};
