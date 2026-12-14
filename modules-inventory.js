'use strict';

// ============================================================================
// 8. المخزن والأصناف والتجميعات (Inventory & Bundles)
// ============================================================================
APP.views.inventory = function (el) {
  const db = APP.db;
  const tab = APP._invViewTab || 'items';
  const cat = APP._invCat || 'الكل';
  const onlyLow = Boolean(APP._invOnlyLow);

  const totalCapital = (db.items || []).reduce((s, i) => s + num(i.stock) * num(i.buyPrice), 0);
  const totalSellVal = (db.items || []).reduce((s, i) => s + num(i.stock) * num(i.sellPrice), 0);
  const lowCount = (db.items || []).filter(i => num(i.stock) <= num(i.minStock)).length;

  el.innerHTML = `
    <div class="grid grid-3 mb-3">
      <div class="card kpi-card"><div><div class="text-xs text-sub">إجمالي الأصناف</div><div class="text-xl font-black">${db.items.length} صنف</div></div><div class="kpi-icon" style="background:rgba(56,189,248,0.14);color:#38BDF8;">${icon('inventory', 22)}</div></div>
      <div class="card kpi-card"><div><div class="text-xs text-sub">${isAdmin() ? 'رأس مال المخزون (بالتكلفة)' : 'القيمة البيعية للمخزون'}</div><div class="text-xl font-black text-accent">${fmtMoney(isAdmin() ? totalCapital : totalSellVal)}</div>${isAdmin() ? `<div class="text-xs text-muted">القيمة البيعية: ${fmtMoney(totalSellVal)}</div>` : ''}</div><div class="kpi-icon" style="background:rgba(16,185,129,0.14);color:#10B981;">${icon('dollar', 22)}</div></div>
      <div class="card kpi-card"><div><div class="text-xs text-sub">تنبيهات النواقص</div><div class="text-xl font-black ${lowCount ? 'text-red' : 'text-green'}">${lowCount} صنف</div></div><div class="kpi-icon" style="background:rgba(239,68,68,0.14);color:#EF4444;">${icon('alert', 22)}</div></div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div class="tabs-bar">
        <button class="tab-btn ${tab === 'items' ? 'active' : ''}" onclick="APP._invViewTab='items'; refreshCurrentView()">${icon('inventory', 15)} الأصناف والأرصدة</button>
        <button class="tab-btn ${tab === 'bundles' ? 'active' : ''}" onclick="APP._invViewTab='bundles'; refreshCurrentView()">${icon('bundle', 15)} تجميعات PC وباكدجات الكاميرات</button>
      </div>
      <div class="flex gap-2">
        ${tab === 'items'
          ? (isAdmin() ? `<button class="btn btn-primary" onclick="openItemModal()">${icon('plus', 15)} إضافة صنف جديد</button>` : '')
          : (isAdmin() ? `<button class="btn btn-primary" onclick="openNewBundleModal()">${icon('plus', 15)} إنشاء باكدج / تجميعة</button>` : '')}
      </div>
    </div>

    ${tab === 'items' ? `
      <div class="card card-pad">
        <div class="flex flex-wrap gap-2 mb-3">
          <input id="inv-search-input" type="text" style="flex:1;min-width:min(220px,100%);" value="${esc(APP._invSearch || '')}" placeholder="بحث بالاسم أو الكود..." oninput="APP._invSearch=this.value; renderInventoryTableOnly()">
          <select style="width:auto;" onchange="APP._invCat=this.value; renderInventoryTableOnly()">
            <option value="الكل">كل الأقسام</option>
            ${(db.categories || []).map(c => `<option ${cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
          <button id="inv-low-btn" class="btn ${onlyLow ? 'btn-danger' : 'btn-ghost'}" onclick="APP._invOnlyLow=!APP._invOnlyLow; this.className='btn '+(APP._invOnlyLow?'btn-danger':'btn-ghost'); renderInventoryTableOnly()">${icon('alert', 14)} النواقص فقط (${lowCount})</button>
        </div>
        <div id="inv-table-wrap" class="table-wrap"></div>
      </div>
    ` : `
      <div class="grid grid-2">
        ${(db.bundles || []).map(b => {
          let costSum = 0;
          let sellSum = 0;
          const compList = b.components.map(c => {
            const it = db.items.find(x => x.id === c.itemId);
            if (!it) return '';
            costSum += num(it.buyPrice) * num(c.qty);
            sellSum += num(it.sellPrice) * num(c.qty);
            return `<li>${esc(it.name)} × <strong>${c.qty}</strong></li>`;
          }).join('');
          const finalPrice = sellSum + num(b.installFee) - num(b.discount);
          const profit = finalPrice - costSum;
          return `
            <div class="card card-pad flex flex-col justify-between gap-3">
              <div>
                <div class="flex justify-between items-center">
                  <span class="badge badge-blue">${b.type === 'cctv' ? 'باكدج كاميرات' : 'تجميعة كمبيوتر'}</span>
                  ${isAdmin() ? `<span class="text-xs text-green font-bold">ربح متوقع: ${fmtMoney(profit)}</span>` : ''}
                </div>
                <h3 class="font-black text-base mt-2">${esc(b.name)}</h3>
                <ul class="text-xs text-sub mt-2" style="padding-right:18px;">${compList}</ul>
                <div class="text-xs mt-2">أجرة تركيب: ${fmtMoney(b.installFee)} | خصم الباكدج: ${fmtMoney(b.discount)}</div>
              </div>
              <div class="flex items-center justify-between pt-2" style="border-top:1px solid var(--border-soft);">
                <div class="text-lg font-black text-accent">${fmtMoney(finalPrice)}</div>
                <div class="flex gap-2">
                  ${canAccess('pos') ? `<button class="btn btn-success btn-sm" onclick="addBundleToCart('${esc(b.id)}'); navigateTo('pos')">${icon('pos', 14)} بيع في الكاشير</button>` : ''}
                  ${isAdmin() ? `<button class="btn btn-danger btn-sm" onclick="deleteBundle('${esc(b.id)}')">حذف</button>` : ''}
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `}
  `;
  if (tab === 'items') renderInventoryTableOnly();
};

window.renderInventoryTableOnly = function () {
  const wrap = document.getElementById('inv-table-wrap');
  if (!wrap) return;
  const db = APP.db;
  const cat = APP._invCat || 'الكل';
  const q = (APP._invSearch || '').trim().toLowerCase();
  const onlyLow = Boolean(APP._invOnlyLow);
  const admin = isAdmin();

  const items = (db.items || []).filter(i => {
    const catOk = cat === 'الكل' || i.category === cat;
    const lowOk = !onlyLow || num(i.stock) <= num(i.minStock);
    const txtOk = !q || (i.name + ' ' + i.code + ' ' + (i.notes || '')).toLowerCase().includes(q);
    return catOk && lowOk && txtOk;
  });

  wrap.innerHTML = `
    <table class="data-table">
      <thead><tr><th>الكود</th><th>الصنف والقسم</th>${admin ? '<th>الشراء</th>' : ''}<th>البيع قطاعي</th><th>الجملة</th><th>الرصيد</th><th>الضمان</th>${admin ? '<th>إجراءات</th>' : ''}</tr></thead>
      <tbody>
        ${items.map(it => `
          <tr>
            <td class="font-bold text-xs">${esc(it.code)}</td>
            <td>
              <div class="font-bold">${esc(it.name)}</div>
              <div class="text-xs text-muted">${esc(it.category)} ${it.trackSerial ? '• سيريال' : ''}</div>
            </td>
            ${admin ? `<td>${fmtMoney(it.buyPrice)}</td>` : ''}
            <td class="font-bold text-accent">${fmtMoney(it.sellPrice)}</td>
            <td class="text-sub">${fmtMoney(it.wholesalePrice || it.sellPrice)}</td>
            <td><span class="badge ${num(it.stock) <= 0 ? 'badge-red' : num(it.stock) <= num(it.minStock) ? 'badge-amber' : 'badge-green'}">${it.stock} ${esc(it.unit)}</span></td>
            <td class="text-xs">${it.warrantyMonths ? it.warrantyMonths + ' شهر' : '-'}</td>
            ${admin ? `
              <td>
                <div class="flex gap-1">
                  <button class="btn btn-ghost btn-sm" onclick="openItemModal('${esc(it.id)}')">${icon('edit', 13)} تعديل</button>
                  <button class="btn btn-danger btn-sm" onclick="deleteItem('${esc(it.id)}')">${icon('trash', 13)}</button>
                </div>
              </td>
            ` : ''}
          </tr>
        `).join('') || `<tr><td colspan="${admin ? 8 : 6}" class="text-muted text-center p-4">لا توجد أصناف مطابقة</td></tr>`}
      </tbody>
    </table>
  `;
};

window.openItemModal = function (itemId = null) {
  const db = APP.db;
  const it = itemId ? db.items.find(x => x.id === itemId) : null;
  openModal(it ? `تعديل الصنف ${it.code}` : 'إضافة صنف جديد للمخزن', `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">كود / باركود الصنف</label><input id="im-code" type="text" value="${esc(it ? it.code : 'ITM-' + (db.items.length + 101))}"></div>
      <div><label class="field-label">القسم</label><select id="im-cat">${(db.categories || []).map(c => `<option ${it && it.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div style="grid-column:1/-1;"><label class="field-label">اسم الصنف والمواصفات</label><input id="im-name" type="text" value="${esc(it ? it.name : '')}"></div>
      <div><label class="field-label">الشركة المصنعة / العلامة</label><input id="im-brand" type="text" value="${esc(it ? (it.manufacturer || it.brand || '') : '')}" placeholder="Hikvision / HiLook / Dahua"></div>
      <div><label class="field-label">الموديل / رقم الطراز</label><input id="im-model" type="text" value="${esc(it ? (it.model || '') : '')}" placeholder="Model"></div>
      <div><label class="field-label">نوع الجهاز</label><input id="im-device-type" type="text" value="${esc(it ? (it.deviceType || '') : '')}" placeholder="كاميرا / DVR / NVR / إنتركم"></div>
      <div><label class="field-label">الوحدة</label><input id="im-unit" type="text" value="${esc(it ? it.unit : 'قطعة')}"></div>
      <div><label class="field-label">الرصيد الحالي</label><input id="im-stock" type="number" value="${it ? num(it.stock) : 0}"></div>
      <div><label class="field-label">سعر الشراء</label><input id="im-buy" type="number" value="${it ? num(it.buyPrice) : 0}"></div>
      <div><label class="field-label">سعر البيع قطاعي</label><input id="im-sell" type="number" value="${it ? num(it.sellPrice) : 0}"></div>
      <div><label class="field-label">سعر الجملة / التجاري</label><input id="im-whole" type="number" value="${it ? num(it.wholesalePrice) : 0}"></div>
      <div><label class="field-label">حد إعادة الطلب (التنبيه)</label><input id="im-min" type="number" value="${it ? num(it.minStock) : 3}"></div>
      <div><label class="field-label">مدة الضمان (بالشهور)</label><input id="im-war" type="number" value="${it ? num(it.warrantyMonths) : 12}"></div>
      <div class="flex items-center gap-2 mt-4">
        <input id="im-serial" type="checkbox" ${!it || it.trackSerial ? 'checked' : ''}>
        <label for="im-serial" class="text-sm font-bold">تتبع السيريال عند الشراء والبيع</label>
      </div>
    </div>
    <div class="mt-2"><label class="field-label">ملاحظات</label><input id="im-notes" type="text" value="${esc(it ? it.notes : '')}"></div>
  `, `<button class="btn btn-primary" onclick="saveItem('${esc(itemId || '')}')">${icon('save', 15)} حفظ الصنف</button>`);
};

window.saveItem = function (itemId) {
  const name = document.getElementById('im-name').value.trim();
  if (!name) return showToast('أدخل اسم الصنف', 'error');
  const payload = {
    code: document.getElementById('im-code').value.trim() || uid('ITM'),
    name,
    manufacturer: document.getElementById('im-brand').value.trim(),
    brand: document.getElementById('im-brand').value.trim(),
    model: document.getElementById('im-model').value.trim(),
    deviceType: document.getElementById('im-device-type').value.trim(),
    category: document.getElementById('im-cat').value,
    unit: document.getElementById('im-unit').value.trim() || 'قطعة',
    stock: num(document.getElementById('im-stock').value),
    buyPrice: num(document.getElementById('im-buy').value),
    sellPrice: num(document.getElementById('im-sell').value),
    wholesalePrice: num(document.getElementById('im-whole').value),
    minStock: num(document.getElementById('im-min').value),
    warrantyMonths: num(document.getElementById('im-war').value),
    trackSerial: document.getElementById('im-serial').checked,
    notes: document.getElementById('im-notes').value.trim()
  };
  if (itemId) {
    const it = APP.db.items.find(x => x.id === itemId);
    if (it) Object.assign(it, payload);
  } else {
    APP.db.items.unshift({ id: uid('ITM'), ...payload });
  }
  saveDb();
  closeModal();
  refreshCurrentView();
  showToast('تم حفظ الصنف في المخزن', 'success');
};

window.deleteItem = function (id) {
  const it = (APP.db.items || []).find(x => x.id === id);
  openConfirmModal(
    'حذف صنف من المخزن',
    `هل أنت متأكد من حذف (${it ? it.name : 'هذا الصنف'}) نهائياً من المخزن؟`,
    () => {
      if (window.SyncEngine && SyncEngine.trackDelete) SyncEngine.trackDelete(APP.db, 'items', id);
      APP.db.items = APP.db.items.filter(x => x.id !== id);
      saveDb();
      refreshCurrentView();
      showToast('تم حذف الصنف', 'info');
    }
  );
};

window.openNewBundleModal = function () {
  const db = APP.db;
  APP._draftBundleComps = [];
  openModal('إنشاء باكدج كاميرات أو تجميعة PC', `
    <div class="grid grid-2 gap-3 mb-3">
      <div><label class="field-label">اسم الباكدج / التجميعة</label><input id="nb-name" type="text" placeholder="مثال: باكدج 8 كاميرات 5MP كامل"></div>
      <div><label class="field-label">النوع</label><select id="nb-type"><option value="cctv">باكدج كاميرات / أمنية</option><option value="pc">تجميعة كمبيوتر</option></select></div>
      <div><label class="field-label">أجرة التركيب</label><input id="nb-inst" type="number" value="1000"></div>
      <div><label class="field-label">خصم الباكدج</label><input id="nb-disc" type="number" value="300"></div>
    </div>
    <div class="elevated p-3">
      <div class="flex gap-2 mb-2">
        <select id="nb-item" style="flex:1;">${(db.items || []).map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('')}</select>
        <input id="nb-qty" type="number" min="1" value="1" style="width:75px;">
        <button class="btn btn-primary btn-sm" onclick="addDraftBundleComp()">${icon('plus', 14)} إضافة مكون</button>
      </div>
      <div id="nb-list" class="text-xs text-sub">لم تُضف مكونات بعد</div>
    </div>
  `, `<button class="btn btn-success" onclick="saveNewBundle()">${icon('save', 15)} حفظ الباكدج</button>`);
};

window.addDraftBundleComp = function () {
  const id = document.getElementById('nb-item').value;
  const qty = Math.max(1, num(document.getElementById('nb-qty').value));
  APP._draftBundleComps.push({ itemId: id, qty });
  const listEl = document.getElementById('nb-list');
  listEl.innerHTML = APP._draftBundleComps.map(c => {
    const it = APP.db.items.find(x => x.id === c.itemId);
    return `<div>• ${esc(it ? it.name : c.itemId)} × ${c.qty}</div>`;
  }).join('');
};

window.saveNewBundle = function () {
  const name = document.getElementById('nb-name').value.trim();
  if (!name || !APP._draftBundleComps.length) return showToast('أدخل الاسم والمكونات', 'error');
  APP.db.bundles.unshift({
    id: uid('BND'),
    name,
    type: document.getElementById('nb-type').value,
    installFee: num(document.getElementById('nb-inst').value),
    discount: num(document.getElementById('nb-disc').value),
    components: APP._draftBundleComps
  });
  saveDb();
  closeModal();
  refreshCurrentView();
  showToast('تم حفظ الباكدج بنجاح', 'success');
};

window.deleteBundle = function (id) {
  openConfirmModal('حذف باكدج', 'هل تريد حذف هذا الباكدج؟', () => {
    if (window.SyncEngine && SyncEngine.trackDelete) SyncEngine.trackDelete(APP.db, 'bundles', id);
    APP.db.bundles = APP.db.bundles.filter(b => b.id !== id);
    saveDb();
    refreshCurrentView();
  });
};

// ============================================================================
// 9. المشتريات والموردين (Purchases & Suppliers)
// ============================================================================
APP.views.purchases = function (el) {
  const db = APP.db;
  const tab = APP._purTab || 'invoices';

  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div class="tabs-bar">
        <button class="tab-btn ${tab === 'invoices' ? 'active' : ''}" onclick="APP._purTab='invoices'; refreshCurrentView()">${icon('purchases', 15)} فواتير المشتريات (${db.purchases.length})</button>
        <button class="tab-btn ${tab === 'suppliers' ? 'active' : ''}" onclick="APP._purTab='suppliers'; refreshCurrentView()">${icon('customers', 15)} الموردين والتوكيلات (${db.suppliers.length})</button>
      </div>
      <div class="flex gap-2">
        ${tab === 'invoices'
          ? `<button class="btn btn-primary" onclick="openNewPurchaseModal()">${icon('plus', 15)} فاتورة شراء / توريد مخزن</button>`
          : `<button class="btn btn-primary" onclick="openSupplierModal()">${icon('plus', 15)} إضافة مورد</button>`}
      </div>
    </div>

    ${tab === 'invoices' ? `
      <div class="card card-pad">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>رقم الفاتورة</th><th>التاريخ</th><th>المورد</th><th>الأصناف</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th></tr></thead>
            <tbody>
              ${(db.purchases || []).map(p => `
                <tr>
                  <td class="font-bold">${esc(p.number)}</td>
                  <td class="text-xs">${esc(p.date)}</td>
                  <td>${esc(p.supplierName)}</td>
                  <td class="text-xs">${(p.items || []).map(i => `${esc(i.name)} (${i.qty})`).join('<br>')}</td>
                  <td class="font-bold">${fmtMoney(p.total)}</td>
                  <td class="text-green font-bold">${fmtMoney(p.paid)}</td>
                  <td class="${num(p.remaining) > 0 ? 'text-red font-bold' : 'text-muted'}">${fmtMoney(p.remaining)}</td>
                </tr>
              `).join('') || '<tr><td colspan="7" class="text-muted text-center p-4">لا توجد فواتير مشتريات</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    ` : `
      <div class="card card-pad">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>المورد / الوكيل</th><th>الهاتف</th><th>العنوان</th><th>الرصيد المستحق له</th><th>إجراءات</th></tr></thead>
            <tbody>
              ${(db.suppliers || []).map(s => `
                <tr>
                  <td><div class="font-bold">${esc(s.name)}</div><div class="text-xs text-muted">${esc(s.notes || '')}</div></td>
                  <td>${esc(s.phone)}</td>
                  <td class="text-xs">${esc(s.address)}</td>
                  <td class="font-black ${num(s.balance) > 0 ? 'text-red' : 'text-green'}">${fmtMoney(s.balance)}</td>
                  <td>
                    <div class="flex gap-1">
                      ${num(s.balance) > 0 ? `<button class="btn btn-success btn-sm" onclick="paySupplierModal('${esc(s.id)}')">${icon('dollar', 13)} سداد دفعة</button>` : ''}
                      <button class="btn btn-ghost btn-sm" onclick="openSupplierModal('${esc(s.id)}')">${icon('edit', 13)}</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `}
  `;
};

window.openNewPurchaseModal = function () {
  const db = APP.db;
  APP._draftPurItems = [];
  const firstCost = (db.items && db.items[0]) ? num(db.items[0].buyPrice) : 0;
  openModal('تسجيل فاتورة مشتريات وتوريد للمخزن', `
    <div class="grid grid-3 gap-2 mb-3">
      <div><label class="field-label">المورد</label><select id="pur-sup">${(db.suppliers || []).map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></div>
      <div><label class="field-label">رقم فاتورة المورد</label><input id="pur-num" type="text" value="${esc(nextDocNumber(db.purchases, 'number', 'SUP-INV-', 441, 0, true))}"></div>
      <div><label class="field-label">الخزينة الدافعة</label><select id="pur-acc">${(db.accounts || []).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></div>
    </div>
    <div class="elevated p-3 mb-3">
      <div class="flex flex-wrap gap-2 mb-2">
        <select id="pur-item" style="flex:1;min-width:min(200px,100%);" onchange="const it=(APP.db.items||[]).find(x=>x.id===this.value); if(it) document.getElementById('pur-cost').value=num(it.buyPrice);">${(db.items || []).map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('')}</select>
        <input id="pur-qty" type="number" min="1" value="5" style="width:75px;" placeholder="كمية">
        <input id="pur-cost" type="number" min="0" value="${firstCost}" style="width:100px;" placeholder="سعر الشراء">
        <button class="btn btn-primary btn-sm" onclick="addDraftPurchaseItem()">${icon('plus', 14)} إضافة</button>
      </div>
      <div id="pur-items-list" class="text-xs"></div>
    </div>
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">الإجمالي الكلي</label><div id="pur-total-lbl" class="text-lg font-black text-accent p-1">0</div></div>
      <div><label class="field-label">المدفوع للمورد الآن</label><input id="pur-paid" type="number" min="0" value="0"></div>
    </div>
  `, `<button class="btn btn-success" onclick="saveNewPurchase()">${icon('save', 15)} حفظ وتوريد للمخزن</button>`, 'lg');
};

window.addDraftPurchaseItem = function () {
  const id = document.getElementById('pur-item').value;
  const qty = Math.max(1, num(document.getElementById('pur-qty').value));
  const item = APP.db.items.find(x => x.id === id);
  if (!item) return;
  const rawCost = document.getElementById('pur-cost').value;
  const cost = rawCost === '' ? num(item.buyPrice) : Math.max(0, num(rawCost));
  APP._draftPurItems.push({
    itemId: item.id, name: item.name,
    manufacturer: item.manufacturer || item.brand || '',
    model: item.model || '', deviceType: item.deviceType || '',
    trackSerial: Boolean(item.trackSerial), qty, buyPrice: cost, serials: []
  });
  renderDraftPurchaseItems();
  if (item.trackSerial) {
    const serialBox = document.getElementById('pur-serials-' + (APP._draftPurItems.length - 1));
    if (serialBox) serialBox.focus();
  }
  const tot = APP._draftPurItems.reduce((s, r) => s + r.qty * r.buyPrice, 0);
  document.getElementById('pur-total-lbl').textContent = fmtMoney(tot);
  document.getElementById('pur-paid').value = tot;
};

window.updateDraftPurchaseSerials = function (idx, value) {
  const row = APP._draftPurItems && APP._draftPurItems[idx];
  if (!row || !row.trackSerial) return;
  row.serials = String(value || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const count = document.getElementById('pur-serial-count-' + idx);
  if (count) {
    const ok = row.serials.length === num(row.qty);
    count.textContent = row.serials.length + ' / ' + row.qty + ' سيريال';
    count.className = 'text-xs ' + (ok ? 'text-green' : 'text-amber');
  }
};

window.renderDraftPurchaseItems = function () {
  const list = document.getElementById('pur-items-list');
  if (!list) return;
  list.innerHTML = (APP._draftPurItems || []).map((r, idx) => `
    <div class="py-2" style="border-bottom:1px solid var(--border-soft);">
      <div class="flex flex-wrap justify-between gap-2">
        <strong>${esc(r.name)}</strong>
        <span>${r.qty} × ${fmtMoney(r.buyPrice)} = <strong>${fmtMoney(r.qty * r.buyPrice)}</strong></span>
      </div>
      ${r.manufacturer || r.model ? `<div class="text-xs text-muted">${esc([r.manufacturer, r.model].filter(Boolean).join(' • '))}</div>` : ''}
      ${r.trackSerial ? `
        <label class="field-label mt-2">السيريالات — امسح كل جهاز في سطر مستقل (المطلوب ${r.qty})</label>
        <textarea rows="3" id="pur-serials-${idx}" style="width:100%;direction:ltr;text-align:left;" placeholder="امسح السيريال ثم Enter لكل قطعة..." oninput="updateDraftPurchaseSerials(${idx}, this.value)">${esc((r.serials || []).join('\n'))}</textarea>
        <div id="pur-serial-count-${idx}" class="text-xs ${(r.serials || []).length === num(r.qty) ? 'text-green' : 'text-amber'}">${(r.serials || []).length} / ${r.qty} سيريال</div>
      ` : '<div class="text-xs text-muted">هذا الصنف لا يتطلب تتبع السيريال.</div>'}
    </div>
  `).join('');
};

window.saveNewPurchase = function () {
  const db = APP.db;
  if (!APP._draftPurItems.length) return showToast('أضف أصنافاً للفاتورة', 'error');
  const sup = (db.suppliers || []).find(s => s.id === document.getElementById('pur-sup').value) || (db.suppliers || [])[0];
  if (!sup) return showToast('أضف مورداً أولاً قبل تسجيل فاتورة شراء', 'error');
  const accId = document.getElementById('pur-acc').value;
  const numStr = document.getElementById('pur-num').value.trim();
  const total = APP._draftPurItems.reduce((s, r) => s + r.qty * r.buyPrice, 0);
  const paid = Math.min(total, Math.max(0, num(document.getElementById('pur-paid').value)));
  const remaining = Math.max(0, total - paid);
  const serialSet = new Set();
  const normalizedSerials = [];
  for (const row of APP._draftPurItems) {
    if (!row.trackSerial) continue;
    const serials = (row.serials || []).map(x => String(x || '').trim()).filter(Boolean);
    if (serials.length !== num(row.qty)) return showToast(`الصنف "${row.name}" يحتاج ${row.qty} سيريال بالضبط، والمدخل ${serials.length}`, 'error');
    for (const serial of serials) {
      const key = serial.toLowerCase();
      if (serialSet.has(key) || (db.serialRegistry || []).some(x => String(x.serial || '').trim().toLowerCase() === key)) {
        return showToast('السيريال ' + serial + ' مسجل من قبل ولا يمكن توريده مرة أخرى.', 'error');
      }
      serialSet.add(key);
      normalizedSerials.push({ serial, item: row });
    }
  }

  const purchaseId = uid('PUR');
  const purchaseDate = todayYmd();
  db.serialRegistry = Array.isArray(db.serialRegistry) ? db.serialRegistry : [];
  for (const r of APP._draftPurItems) {
    const it = db.items.find(x => x.id === r.itemId);
    if (it) {
      it.stock = num(it.stock) + num(r.qty);
      it.buyPrice = num(r.buyPrice);
    }
  }
  for (const entry of normalizedSerials) {
    const row = entry.item;
    db.serialRegistry.push({
      serial: entry.serial, itemId: row.itemId, itemName: row.name,
      manufacturer: row.manufacturer || '', brand: row.manufacturer || '',
      model: row.model || '', deviceType: row.deviceType || '',
      status: 'in_stock', purchaseInvoiceId: purchaseId, purchaseInvoiceNo: numStr,
      supplierId: sup.id, supplierName: sup.name, purchaseDate,
      purchaseCost: num(row.buyPrice),
      warrantyMonths: num((db.items.find(x => x.id === row.itemId) || {}).warrantyMonths),
      warrantyStart: '', warrantyEnd: '', stockLocation: '',
      createdAt: new Date().toISOString()
    });
  }
  if (remaining > 0) sup.balance = num(sup.balance) + remaining;
  if (paid > 0) recordTreasuryTx('out', accId, paid, 'مشتريات بضاعة', numStr, `شراء من ${sup.name}`);

  db.purchases.unshift({
    id: purchaseId, number: numStr, date: purchaseDate,
    supplierId: sup.id, supplierName: sup.name,
    items: APP._draftPurItems.map(row => ({ ...row, serials: (row.serials || []).slice() })),
    total, paid, remaining, accountId: accId, notes: ''
  });
  saveDb();
  closeModal();
  refreshCurrentView();
  showToast('تم حفظ فاتورة الشراء وتحديث المخزن', 'success');
};

window.openSupplierModal = function (supId = null) {
  const s = supId ? APP.db.suppliers.find(x => x.id === supId) : null;
  openModal(s ? 'تعديل بيانات مورد' : 'إضافة مورد جديد', `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">اسم المورد / التوكيل</label><input id="sm-name" type="text" value="${esc(s ? s.name : '')}"></div>
      <div><label class="field-label">الهاتف</label><input id="sm-phone" type="text" value="${esc(s ? s.phone : '')}"></div>
      <div><label class="field-label">العنوان</label><input id="sm-addr" type="text" value="${esc(s ? s.address : '')}"></div>
      <div><label class="field-label">رصيد مستحق له</label><input id="sm-bal" type="number" value="${s ? num(s.balance) : 0}"></div>
    </div>
    <div class="mt-2"><label class="field-label">ملاحظات</label><input id="sm-notes" type="text" value="${esc(s ? s.notes : '')}"></div>
  `, `<button class="btn btn-primary" onclick="saveSupplier('${esc(supId || '')}')">حفظ</button>`);
};

window.saveSupplier = function (supId) {
  const name = document.getElementById('sm-name').value.trim();
  if (!name) return showToast('أدخل اسم المورد', 'error');
  const data = {
    name,
    phone: document.getElementById('sm-phone').value.trim(),
    address: document.getElementById('sm-addr').value.trim(),
    balance: num(document.getElementById('sm-bal').value),
    notes: document.getElementById('sm-notes').value.trim()
  };
  if (supId) Object.assign(APP.db.suppliers.find(x => x.id === supId), data);
  else APP.db.suppliers.push({ id: uid('SUP'), ...data });
  saveDb();
  closeModal();
  refreshCurrentView();
};

window.paySupplierModal = function (supId) {
  const s = APP.db.suppliers.find(x => x.id === supId);
  if (!s) return;
  openModal(`سداد دفعة للمورد: ${s.name}`, `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">المبلغ (المستحق ${fmtMoney(s.balance)})</label><input id="ps-amt" type="number" value="${s.balance}"></div>
      <div><label class="field-label">الصرف من</label><select id="ps-acc">${(APP.db.accounts || []).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></div>
    </div>
  `, `<button class="btn btn-success" onclick="saveSupplierPay('${esc(supId)}')">تأكيد السداد</button>`);
};

window.saveSupplierPay = function (supId) {
  const s = APP.db.suppliers.find(x => x.id === supId);
  if (!s) return;
  const amt = Math.min(num(s.balance), Math.max(0, num(document.getElementById('ps-amt').value)));
  if (amt <= 0) return showToast('أدخل مبلغاً صحيحاً', 'error');
  s.balance = Math.max(0, num(s.balance) - amt);
  recordTreasuryTx('out', document.getElementById('ps-acc').value, amt, 'سداد موردين', s.id, `دفعة للمورد ${s.name}`);
  saveDb();
  closeModal();
  refreshCurrentView();
  showToast('تم تسجيل السداد للمورد', 'success');
};
