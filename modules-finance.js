'use strict';

// ============================================================================
// 10. العملاء والفنيين (Customers & Technicians)
// ============================================================================
APP.views.customers = function (el) {
  const db = APP.db;
  const tab = APP._custTab || 'customers';

  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div class="tabs-bar">
        <button class="tab-btn ${tab === 'customers' ? 'active' : ''}" onclick="APP._custTab='customers'; refreshCurrentView()">${icon('customers', 15)} العملاء والشركات (${db.customers.length})</button>
        <button class="tab-btn ${tab === 'techs' ? 'active' : ''}" onclick="APP._custTab='techs'; refreshCurrentView()">${icon('maintenance', 15)} الفنيين والمهندسين (${db.technicians.length})</button>
      </div>
      <div class="flex gap-2">
        ${tab === 'customers'
          ? `<button class="btn btn-primary" onclick="openCustomerModal()">${icon('plus', 15)} إضافة عميل</button>`
          : `<button class="btn btn-primary" onclick="openTechModal()">${icon('plus', 15)} إضافة فني / مهندس</button>`}
      </div>
    </div>

    ${tab === 'customers' ? `
      <div class="card card-pad">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>العميل</th><th>النوع</th><th>الهاتف</th><th>العنوان</th><th>المديونية المستحقة</th><th>إجراءات</th></tr></thead>
            <tbody>
              ${(db.customers || []).map(c => `
                <tr>
                  <td><div class="font-bold">${esc(c.name)}</div><div class="text-xs text-muted">${esc(c.notes || '')}</div></td>
                  <td><span class="badge badge-slate">${esc(c.type)}</span></td>
                  <td>${esc(c.phone)}</td>
                  <td class="text-xs">${esc(c.address)}</td>
                  <td class="font-black ${num(c.balance) > 0 ? 'text-amber' : 'text-green'}">${fmtMoney(c.balance)}</td>
                  <td>
                    <div class="flex gap-1">
                      ${num(c.balance) > 0 ? `<button class="btn btn-success btn-sm" onclick="collectCustomerDebtModal('${esc(c.id)}')">${icon('dollar', 13)} تحصيل</button>` : ''}
                      <button class="btn btn-primary btn-sm" onclick="openCustomerWorkspace('${esc(c.id)}')">فتح</button>
                      <button class="btn btn-ghost btn-sm" onclick="printCustomerStatement('${esc(c.id)}')">${icon('printer', 13)} كشف حساب</button>
                      ${c.id !== 'CUST-00' ? `<button class="btn btn-ghost btn-sm" onclick="openCustomerModal('${esc(c.id)}')">${icon('edit', 13)}</button>` : ''}
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : `
      <div class="grid grid-3">
        ${(db.technicians || []).map(t => {
          const prjs = (db.projects || []).filter(p => p.technicianId === t.id);
          const tix = (db.maintenanceTickets || []).filter(m => m.technicianId === t.id);
          const installSum = prjs.reduce((s, p) => s + num(p.installFee), 0);
          const estComm = Math.round((installSum * num(t.commissionPct)) / 100);
          return `
            <div class="card card-pad flex flex-col gap-2">
              <div class="flex justify-between items-start">
                <div>
                  <h3 class="font-black text-base">${esc(t.name)}</h3>
                  <div class="text-xs text-accent">${esc(t.specialty)}</div>
                  <div class="text-xs text-muted">${esc(t.phone)}</div>
                </div>
                <button class="btn btn-ghost btn-sm" onclick="openTechModal('${esc(t.id)}')">${icon('edit', 13)}</button>
              </div>
              <div class="elevated p-2 grid grid-2 gap-2 text-xs">
                <div><span class="text-muted">الراتب الأساسي</span><div class="font-bold">${fmtMoney(t.baseSalary)}</div></div>
                <div><span class="text-muted">نسبة التركيبات</span><div class="font-bold">${t.commissionPct}% (${fmtMoney(estComm)})</div></div>
                <div><span class="text-muted">مشاريع / صيانة</span><div class="font-bold">${prjs.length} مشروع / ${tix.length} تذكرة</div></div>
                <div><span class="text-muted">عهدة نقدية معه</span><div class="font-bold text-amber">${fmtMoney(t.custodyBalance)}</div></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `}
  `;
};

window.renderCustomerWorkspace = function (el, customerId) {
  const customer = (APP.db.customers || []).find(item => item.id === customerId);
  if (!customer) {
    el.innerHTML = '<div class="card card-pad text-amber">العميل غير موجود أو تم حذفه.</div>';
    return;
  }
  const invoices = (APP.db.invoices || []).filter(item => item.customerId === customer.id);
  const projects = (APP.db.projects || []).filter(item => item.customerId === customer.id);
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div><h2 class="font-black text-lg">${esc(customer.name)}</h2><div class="text-xs text-muted">${esc(customer.type || 'عميل')} • ${esc(customer.phone || '')}</div></div>
      <div class="flex flex-wrap gap-2">
        <button class="btn btn-ghost btn-sm" onclick="printCustomerStatement('${esc(customer.id)}')">كشف حساب</button>
        <button class="btn btn-ghost btn-sm" onclick="openCustomerModal('${esc(customer.id)}')">تعديل البيانات</button>
        ${num(customer.balance) > 0 ? `<button class="btn btn-success btn-sm" onclick="collectCustomerDebtModal('${esc(customer.id)}')">تحصيل مديونية</button>` : ''}
      </div>
    </div>
    <div class="grid grid-3 gap-2 mb-3">
      <div class="card card-pad"><div class="text-xs text-muted">الرصيد المستحق</div><div class="text-xl font-black ${num(customer.balance) > 0 ? 'text-amber' : 'text-green'}">${fmtMoney(customer.balance)}</div></div>
      <div class="card card-pad"><div class="text-xs text-muted">عدد الفواتير</div><div class="text-xl font-black">${invoices.length}</div></div>
      <div class="card card-pad"><div class="text-xs text-muted">عدد المشاريع</div><div class="text-xl font-black">${projects.length}</div></div>
    </div>
    <div class="card card-pad mb-3">
      <h3 class="font-black mb-2">بيانات التواصل</h3>
      <div class="grid grid-2 gap-2 text-sm">
        <div>الهاتف: <strong>${esc(customer.phone || '-')}</strong></div>
        <div>النوع: <strong>${esc(customer.type || '-')}</strong></div>
        <div class="col-span-2">العنوان: <strong>${esc(customer.address || '-')}</strong></div>
      </div>
      ${customer.notes ? `<div class="text-xs text-muted mt-2">ملاحظات: ${esc(customer.notes)}</div>` : ''}
    </div>
    <div class="card card-pad mb-3">
      <h3 class="font-black mb-2">فواتير العميل</h3>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>رقم الفاتورة</th><th>التاريخ</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th></th></tr></thead>
        <tbody>${invoices.map(inv => `<tr><td>${esc(inv.number)}</td><td>${fmtDate(inv.date)}</td><td>${fmtMoney(inv.total)}</td><td>${fmtMoney(inv.paid)}</td><td>${fmtMoney(inv.remaining)}</td><td><button class="btn btn-primary btn-sm" onclick="openInvoiceWorkspace('${esc(inv.id)}')">فتح الفاتورة</button></td></tr>`).join('') || '<tr><td colspan="6">لا توجد فواتير مسجلة لهذا العميل.</td></tr>'}</tbody>
      </table></div>
    </div>
    <div class="card card-pad">
      <h3 class="font-black mb-2">مشاريع وتركيبات العميل</h3>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>الكود</th><th>المشروع</th><th>المرحلة</th><th>قيمة التعاقد</th><th>المدفوع</th><th>المتبقي</th></tr></thead>
        <tbody>${projects.map(project => `<tr><td>${esc(project.code || '-')}</td><td>${esc(project.title || '-')}</td><td>${esc(project.stage || '-')}</td><td>${fmtMoney(project.contractTotal)}</td><td>${fmtMoney(project.paidAmount)}</td><td>${fmtMoney(num(project.contractTotal) - num(project.paidAmount))}</td></tr>`).join('') || '<tr><td colspan="6">لا توجد مشاريع مسجلة لهذا العميل.</td></tr>'}</tbody>
      </table></div>
    </div>
  `;
};

window.openCustomerModal = function (custId = null) {
  const c = custId ? APP.db.customers.find(x => x.id === custId) : null;
  openModal(c ? 'تعديل بيانات عميل' : 'إضافة عميل جديد', `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">الاسم</label><input id="cm-name" type="text" value="${esc(c ? c.name : '')}"></div>
      <div><label class="field-label">الهاتف</label><input id="cm-phone" type="text" value="${esc(c ? c.phone : '')}"></div>
      <div><label class="field-label">التصنيف</label><select id="cm-type">${['فرد', 'شركة', 'تجاري', 'مصنع'].map(t => `<option ${c && c.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><label class="field-label">الرصيد الافتتاحي / المديونية</label><input id="cm-bal" type="number" value="${c ? num(c.balance) : 0}"></div>
    </div>
    <div class="mt-2"><label class="field-label">العنوان</label><input id="cm-addr" type="text" value="${esc(c ? c.address : '')}"></div>
    <div class="mt-2"><label class="field-label">ملاحظات</label><input id="cm-notes" type="text" value="${esc(c ? c.notes : '')}"></div>
  `, `<button class="btn btn-primary" onclick="saveCustomer('${esc(custId || '')}')">حفظ</button>`);
};

window.saveCustomer = function (custId) {
  const name = document.getElementById('cm-name').value.trim();
  if (!name) return showToast('أدخل اسم العميل', 'error');
  const data = {
    name,
    phone: document.getElementById('cm-phone').value.trim(),
    type: document.getElementById('cm-type').value,
    balance: num(document.getElementById('cm-bal').value),
    address: document.getElementById('cm-addr').value.trim(),
    notes: document.getElementById('cm-notes').value.trim()
  };
  if (custId) Object.assign(APP.db.customers.find(x => x.id === custId), data);
  else APP.db.customers.push({ id: uid('CUST'), ...data });
  saveDb();
  closeModal();
  refreshCurrentView();
};

window.collectCustomerDebtModal = function (custId) {
  const c = APP.db.customers.find(x => x.id === custId);
  if (!c) return;
  openModal(`تحصيل من العميل: ${c.name}`, `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">المبلغ (المستحق ${fmtMoney(c.balance)})</label><input id="ccd-amt" type="number" value="${c.balance}"></div>
      <div><label class="field-label">الخزينة المستلمة</label><select id="ccd-acc">${(APP.db.accounts || []).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></div>
    </div>
  `, `<button class="btn btn-success" onclick="saveCustomerDebtCollect('${esc(custId)}')">تأكيد التحصيل</button>`);
};

window.saveCustomerDebtCollect = function (custId) {
  const c = APP.db.customers.find(x => x.id === custId);
  if (!c) return;
  const amt = Math.min(num(c.balance), Math.max(0, num(document.getElementById('ccd-amt').value)));
  if (amt <= 0) return showToast('أدخل مبلغاً صحيحاً', 'error');
  c.balance = Math.max(0, num(c.balance) - amt);
  recordTreasuryTx('in', document.getElementById('ccd-acc').value, amt, 'تحصيل عملاء', c.id, `سداد من ${c.name}`);
  saveDb();
  closeModal();
  refreshCurrentView();
  showToast('تم التحصيل بنجاح', 'success');
};

window.printCustomerStatement = function (custId) {
  const db = APP.db;
  const c = db.customers.find(x => x.id === custId);
  if (!c) return;
  const invs = (db.invoices || []).filter(i => i.customerId === c.id);
  const prjs = (db.projects || []).filter(p => p.customerId === c.id);
  printHtmlDocument(`
    <h2 style="margin-bottom:4px;">كشف حساب عميل: ${esc(c.name)}</h2>
    <div>الهاتف: ${esc(c.phone)} | العنوان: ${esc(c.address)} | الرصيد الحالي: <strong>${fmtMoney(c.balance)}</strong></div>
    <h4 style="margin-top:14px;">الفواتير</h4>
    <table class="print-table">
      <thead><tr><th>رقم الفاتورة</th><th>التاريخ</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th></tr></thead>
      <tbody>${invs.map(i => `<tr><td>${esc(i.number)}</td><td>${fmtDate(i.date)}</td><td>${fmtMoney(i.total)}</td><td>${fmtMoney(i.paid)}</td><td>${fmtMoney(i.remaining)}</td></tr>`).join('') || '<tr><td colspan="5">لا توجد فواتير</td></tr>'}</tbody>
    </table>
    <h4 style="margin-top:14px;">المشاريع والتركيبات</h4>
    <table class="print-table">
      <thead><tr><th>الكود</th><th>المشروع</th><th>قيمة العقد</th><th>المدفوع</th><th>المتبقي</th></tr></thead>
      <tbody>${prjs.map(p => `<tr><td>${esc(p.code)}</td><td>${esc(p.title)}</td><td>${fmtMoney(p.contractTotal)}</td><td>${fmtMoney(p.paidAmount)}</td><td>${fmtMoney(num(p.contractTotal) - num(p.paidAmount))}</td></tr>`).join('') || '<tr><td colspan="5">لا توجد مشاريع</td></tr>'}</tbody>
    </table>
  `);
};

window.openTechModal = function (techId = null) {
  const t = techId ? APP.db.technicians.find(x => x.id === techId) : null;
  openModal(t ? 'تعديل بيانات فني/مهندس' : 'إضافة فني / مهندس جديد', `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">الاسم</label><input id="tm-name" type="text" value="${esc(t ? t.name : '')}"></div>
      <div><label class="field-label">التخصص</label><input id="tm-spec" type="text" value="${esc(t ? t.specialty : 'كاميرات وتيار خفيف')}"></div>
      <div><label class="field-label">الهاتف</label><input id="tm-phone" type="text" value="${esc(t ? t.phone : '')}"></div>
      <div><label class="field-label">الراتب الأساسي</label><input id="tm-sal" type="number" value="${t ? num(t.baseSalary) : 5000}"></div>
      <div><label class="field-label">نسبة العمولة من التركيبات %</label><input id="tm-comm" type="number" value="${t ? num(t.commissionPct) : 10}"></div>
      <div><label class="field-label">رصيد العهدة</label><input id="tm-cust" type="number" value="${t ? num(t.custodyBalance) : 0}"></div>
    </div>
  `, `<button class="btn btn-primary" onclick="saveTech('${esc(techId || '')}')">حفظ</button>`);
};

window.saveTech = function (techId) {
  const name = document.getElementById('tm-name').value.trim();
  if (!name) return showToast('أدخل الاسم', 'error');
  const data = {
    name,
    specialty: document.getElementById('tm-spec').value.trim(),
    phone: document.getElementById('tm-phone').value.trim(),
    baseSalary: num(document.getElementById('tm-sal').value),
    commissionPct: num(document.getElementById('tm-comm').value),
    custodyBalance: num(document.getElementById('tm-cust').value)
  };
  if (techId) Object.assign(APP.db.technicians.find(x => x.id === techId), data);
  else APP.db.technicians.push({ id: uid('TECH'), ...data });
  saveDb();
  closeModal();
  refreshCurrentView();
};

// ============================================================================
// 11. الخزينة والمصروفات والتقارير المالية (Finance & P&L)
// ============================================================================
APP.views.finance = function (el) {
  const db = APP.db;
  const tab = APP._finTab || 'treasury';
  const totalAccounts = (db.accounts || []).reduce((s, a) => s + num(a.balance), 0);

  const salesRev = (db.invoices || []).filter(i => !i.returned).reduce((s, i) => s + num(i.total), 0);
  const salesCost = (db.invoices || []).filter(i => !i.returned).reduce((s, i) => s + num(i.totalCost), 0);
  const prjRev = (db.projects || []).reduce((s, p) => s + num(p.contractTotal), 0);
  const prjCost = (db.projects || []).reduce((s, p) => s + (p.materials || []).reduce((m, x) => m + num(x.qty) * num(x.cost), 0), 0);
  const mntRev = (db.maintenanceTickets || []).reduce((s, t) => s + num(t.totalCost), 0);
  const amcRev = (db.amcContracts || []).reduce((s, a) => s + num(a.annualFee), 0);
  const totalExp = (db.expenses || []).reduce((s, e) => s + num(e.amount), 0);
  const netProfit = (salesRev - salesCost) + (prjRev - prjCost) + mntRev + amcRev - totalExp;

  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div class="tabs-bar">
        <button class="tab-btn ${tab === 'treasury' ? 'active' : ''}" onclick="APP._finTab='treasury'; refreshCurrentView()">${icon('finance', 15)} الخزينة وحركة الأموال</button>
        <button class="tab-btn ${tab === 'expenses' ? 'active' : ''}" onclick="APP._finTab='expenses'; refreshCurrentView()">${icon('dollar', 15)} المصروفات التشغيلية</button>
        <button class="tab-btn ${tab === 'pnl' ? 'active' : ''}" onclick="APP._finTab='pnl'; refreshCurrentView()">${icon('chart', 15)} تقرير الأرباح والخسائر</button>
      </div>
      <div class="flex gap-2">
        <button class="btn btn-primary" onclick="openExpenseModal()">${icon('plus', 15)} تسجيل مصروف</button>
        <button class="btn btn-ghost" onclick="openTreasuryTransferModal()">${icon('arrowRightLeft', 15)} إيداع / سحب / تحويل</button>
      </div>
    </div>

    ${tab === 'treasury' ? `
      <div class="grid grid-4 mb-3">
        ${(db.accounts || []).map(a => `
          <div class="card kpi-card">
            <div><div class="text-xs text-sub">${esc(a.name)}</div><div class="text-xl font-black text-accent mt-1">${fmtMoney(a.balance)}</div></div>
            <div class="kpi-icon" style="background:rgba(56,189,248,0.14);color:#38BDF8;">${icon(a.type === 'wallet' ? 'smartphone' : 'finance', 20)}</div>
          </div>
        `).join('')}
        <div class="card kpi-card">
          <div><div class="text-xs text-sub">إجمالي السيولة المتاحة</div><div class="text-xl font-black text-green mt-1">${fmtMoney(totalAccounts)}</div></div>
          <div class="kpi-icon" style="background:rgba(16,185,129,0.14);color:#10B981;">${icon('dollar', 20)}</div>
        </div>
      </div>
      <div class="card card-pad">
        <h3 class="font-black text-base mb-3">سجل حركات الخزينة والبنك</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>التاريخ</th><th>النوع</th><th>الحساب</th><th>البند</th><th>المرجع</th><th>المبلغ</th><th>ملاحظات</th></tr></thead>
            <tbody>
              ${(db.treasuryTx || []).slice(0, 40).map(tx => {
                const acc = (db.accounts || []).find(a => a.id === tx.accountId);
                return `
                  <tr>
                    <td class="text-xs">${fmtDate(tx.date)}</td>
                    <td><span class="badge ${tx.type === 'in' ? 'badge-green' : 'badge-red'}">${tx.type === 'in' ? 'وارد +' : 'منصرف -'}</span></td>
                    <td class="text-xs">${esc(acc ? acc.name : tx.accountId)}</td>
                    <td>${esc(tx.category)}</td>
                    <td class="text-xs font-bold">${esc(tx.ref)}</td>
                    <td class="font-black ${tx.type === 'in' ? 'text-green' : 'text-red'}">${fmtMoney(tx.amount)}</td>
                    <td class="text-xs text-sub">${esc(tx.note)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : tab === 'expenses' ? `
      <div class="card card-pad">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>التاريخ</th><th>البند</th><th>البيان</th><th>الحساب</th><th>المبلغ</th></tr></thead>
            <tbody>
              ${(db.expenses || []).map(e => {
                const acc = (db.accounts || []).find(a => a.id === e.accountId);
                return `<tr><td>${esc(e.date)}</td><td><span class="badge badge-slate">${esc(e.category)}</span></td><td class="font-bold">${esc(e.title)}</td><td class="text-xs">${esc(acc ? acc.name : '')}</td><td class="text-red font-black">${fmtMoney(e.amount)}</td></tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : `
      <div class="card card-pad">
        <div class="flex justify-between items-center mb-3">
          <h3 class="font-black text-base">ملخص الأرباح والخسائر الشامل</h3>
          <button class="btn btn-primary btn-sm" onclick="printPnlReport()">${icon('printer', 14)} طباعة التقرير المالي</button>
        </div>
        <div id="pnl-report-box" class="grid grid-2 gap-4">
          <div class="elevated p-4 flex flex-col gap-2">
            <div class="font-black text-sm text-accent mb-1">الإيرادات ومجمل الربح</div>
            <div class="flex justify-between"><span>مبيعات الفواتير:</span><strong>${fmtMoney(salesRev)}</strong></div>
            <div class="flex justify-between text-sub"><span>(-) تكلفة البضاعة المباعة:</span><span>${fmtMoney(salesCost)}</span></div>
            <div class="flex justify-between"><span>عقود مشاريع التركيبات:</span><strong>${fmtMoney(prjRev)}</strong></div>
            <div class="flex justify-between text-sub"><span>(-) تكلفة خامات المشاريع:</span><span>${fmtMoney(prjCost)}</span></div>
            <div class="flex justify-between"><span>إيرادات الصيانة وعقود AMC:</span><strong>${fmtMoney(mntRev + amcRev)}</strong></div>
          </div>
          <div class="elevated p-4 flex flex-col justify-between">
            <div>
              <div class="font-black text-sm text-red mb-2">المصروفات والنتيجة النهائية</div>
              <div class="flex justify-between"><span>إجمالي المصروفات التشغيلية والمواقع:</span><strong class="text-red">${fmtMoney(totalExp)}</strong></div>
            </div>
            <div class="pt-3 mt-3" style="border-top:1px solid var(--border-soft);">
              <div class="text-xs text-sub">صافي الربح التقديري</div>
              <div class="text-2xl font-black ${netProfit >= 0 ? 'text-green' : 'text-red'}">${fmtMoney(netProfit)}</div>
            </div>
          </div>
        </div>
      </div>
    `}
  `;
};

window.openExpenseModal = function () {
  openModal('تسجيل مصروف تشغيلي', `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">التصنيف</label><select id="ex-cat"><option>إيجار ومرافق</option><option>رواتب وحوافز</option><option>انتقالات مواقع</option><option>أدوات ومستلزمات تركيب</option><option>دعاية وإعلان</option><option>مصروفات أخرى</option></select></div>
      <div><label class="field-label">المبلغ</label><input id="ex-amt" type="number" min="1" value="0"></div>
      <div><label class="field-label">الصرف من</label><select id="ex-acc">${(APP.db.accounts || []).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></div>
      <div><label class="field-label">التاريخ</label><input id="ex-date" type="date" value="${todayYmd()}"></div>
    </div>
    <div class="mt-2"><label class="field-label">الوصف / البيان</label><input id="ex-title" type="text"></div>
  `, `<button class="btn btn-primary" onclick="saveExpense()">تسجيل المصروف</button>`);
};

window.saveExpense = function () {
  const amt = num(document.getElementById('ex-amt').value);
  const title = document.getElementById('ex-title').value.trim();
  if (amt <= 0 || !title) return showToast('أدخل المبلغ والبيان', 'error');
  const accId = document.getElementById('ex-acc').value;
  const cat = document.getElementById('ex-cat').value;
  const id = uid('EXP');
  APP.db.expenses.unshift({ id, date: document.getElementById('ex-date').value, category: cat, title, amount: amt, accountId: accId, notes: '' });
  recordTreasuryTx('out', accId, amt, cat, id, title);
  saveDb();
  closeModal();
  refreshCurrentView();
  showToast('تم تسجيل المصروف', 'success');
};

window.openTreasuryTransferModal = function () {
  const accOpts = (APP.db.accounts || []).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');
  openModal('إيداع / سحب / تحويل خزينة', `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">العملية</label><select id="tr-op"><option value="in">إيداع رصيد (تغذية خزينة)</option><option value="out">سحب شخصي / مسحوبات</option><option value="move">تحويل بين حسابين</option></select></div>
      <div><label class="field-label">المبلغ</label><input id="tr-amt" type="number" min="1" value="0"></div>
      <div><label class="field-label">من / إلى الحساب الأساسي</label><select id="tr-a1">${accOpts}</select></div>
      <div><label class="field-label">الحساب المستلم (في حالة التحويل)</label><select id="tr-a2">${accOpts}</select></div>
    </div>
    <div class="mt-2"><label class="field-label">ملاحظة</label><input id="tr-note" type="text"></div>
  `, `<button class="btn btn-primary" onclick="saveTreasuryOp()">تنفيذ العملية</button>`);
};

window.saveTreasuryOp = function () {
  const op = document.getElementById('tr-op').value;
  const amt = num(document.getElementById('tr-amt').value);
  const a1 = document.getElementById('tr-a1').value;
  const a2 = document.getElementById('tr-a2').value;
  const note = document.getElementById('tr-note').value.trim() || 'حركة خزينة يدوية';
  if (amt <= 0) return;
  if (op === 'move') {
    if (a1 === a2) return showToast('اختر حسابين مختلفين للتحويل', 'error');
    recordTreasuryTx('out', a1, amt, 'تحويل داخلي', 'TRF', note);
    recordTreasuryTx('in', a2, amt, 'تحويل داخلي', 'TRF', note);
  } else {
    recordTreasuryTx(op, a1, amt, op === 'in' ? 'إيداع خزينة' : 'مسحوبات', 'MAN', note);
  }
  saveDb();
  closeModal();
  refreshCurrentView();
  showToast('تم تنفيذ الحركة المالية', 'success');
};

window.printPnlReport = function () {
  const box = document.getElementById('pnl-report-box');
  if (!box) return;
  printHtmlDocument(`<h2>تقرير الأرباح والخسائر — ${esc(APP.db.settings.companyName)}</h2><div>تاريخ التقرير: ${todayYmd()}</div><hr>` + box.innerHTML);
};

// ============================================================================
 // 12. إدارة المستخدمين والصلاحيات (User Management)
 // ============================================================================
APP.views.users = function (el) {
  const users = Array.isArray(APP.db.users) ? APP.db.users : [];
  const activeId = (APP.db.settings || {}).activeUserId;
  const roleInfo = {
    admin: { label: 'مدير شامل', detail: 'كل أقسام البرنامج وإدارة المستخدمين والإعدادات.' },
    cashier: { label: 'مبيعات وكاشير', detail: 'لوحة التحكم، البيع، الفواتير، المقايسات، العملاء، المخزن، والصيانة.' },
    tech: { label: 'مهندس / فني', detail: 'لوحة التحكم، المشاريع، الحاسبة، الصيانة، المخزن، والمقايسات.' }
  };
  const admins = users.filter(u => u.role === 'admin').length;
  const withoutPin = users.filter(u => !u.pinHash).length;
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div>
        <h2 class="font-black text-lg">إدارة المستخدمين</h2>
        <p class="text-sm text-sub">أضف حساباً مستقلاً لكل موظف وحدد مستوى الوصول المناسب له.</p>
      </div>
      <button class="btn btn-primary" onclick="openUserEditor()">${icon('plus', 15)} إضافة مستخدم</button>
    </div>
    <div class="grid grid-3 gap-3 mb-4">
      <div class="card card-pad"><div class="text-xs text-sub">إجمالي المستخدمين</div><div class="font-black text-2xl">${users.length}</div></div>
      <div class="card card-pad"><div class="text-xs text-sub">المديرون</div><div class="font-black text-2xl">${admins}</div></div>
      <div class="card card-pad"><div class="text-xs text-sub">بحاجة إلى PIN</div><div class="font-black text-2xl">${withoutPin}</div></div>
    </div>
    <div class="card card-pad mb-4">
      <h3 class="font-black mb-3">مستويات الصلاحيات المتاحة</h3>
      <div class="grid grid-3 gap-3">
        ${Object.entries(roleInfo).map(([role, info]) => `
          <div class="elevated p-3">
            <div class="font-bold mb-1">${esc(info.label)}</div>
            <div class="text-xs text-sub">${esc(info.detail)}</div>
          </div>
        `).join('')}
      </div>
      <p class="text-xs text-muted mt-3">الصلاحيات الحالية مبنية على أدوار جاهزة. المدير فقط يستطيع إضافة المستخدمين وتعديلهم وحذفهم.</p>
    </div>
    <div class="card card-pad">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 class="font-black">حسابات الموظفين</h3>
        <span class="text-xs text-sub">${users.length} حساب</span>
      </div>
      ${users.length ? `
        <div class="flex flex-col gap-2">
          ${users.map(u => {
            const role = roleInfo[u.role] || { label: 'دور غير معروف', detail: '' };
            const isActive = u.id === activeId;
            return `
              <div class="elevated p-3 flex flex-wrap items-center justify-between gap-3">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <strong>${esc(u.name)}</strong>
                    <span class="badge ${u.role === 'admin' ? 'badge-green' : 'badge-blue'}">${esc(role.label)}</span>
                    ${isActive ? '<span class="badge badge-green">نشط حالياً</span>' : ''}
                  </div>
                  <div class="text-xs text-sub mt-1">${u.pinHash ? 'محمي برمز PIN' : 'لم يتم إعداد PIN بعد'} · ${esc(role.detail)}</div>
                </div>
                <div class="flex flex-wrap gap-1">
                  <button class="btn btn-ghost btn-sm" onclick="openUserEditor('${esc(u.id)}')">تعديل الدور</button>
                  <button class="btn btn-ghost btn-sm" onclick="setUserPin('${esc(u.id)}')">${u.pinHash ? 'تغيير PIN' : 'تعيين PIN'}</button>
                  <button class="btn btn-danger btn-sm" onclick="deleteManagedUser('${esc(u.id)}')">حذف</button>
                </div>
              </div>`;
          }).join('')}
        </div>` : '<div class="empty-state p-4 text-center">لا يوجد مستخدمون مسجلون.</div>'}
    </div>
  `;
};

// ============================================================================
// 13. الإعدادات والنسخ الاحتياطي (Settings & Backups)
// ============================================================================
APP.views.settings = function (el) {
  const s = APP.db.settings;
  const meta = window.SyncEngine ? SyncEngine.getMeta() : {};
  const logs = window.SyncEngine && SyncEngine.getSyncLog ? SyncEngine.getSyncLog() : [];
  el.innerHTML = `
    <div class="grid grid-2">
      <div class="flex flex-col gap-4">
        <div class="card card-pad">
          <h3 class="font-black text-base mb-3 flex items-center gap-2">${icon('projects', 18)} بيانات الشركة / المحل والإعدادات</h3>
          <div class="grid grid-2 gap-3">
            <div style="grid-column:1/-1;"><label class="field-label">اسم المحل / الشركة</label><input id="st-name" type="text" value="${esc(s.companyName)}"></div>
            <div style="grid-column:1/-1;"><label class="field-label">الشعار اللفظي (Tagline)</label><input id="st-tag" type="text" value="${esc(s.tagline)}"></div>
            <div><label class="field-label">أرقام الهاتف</label><input id="st-phone" type="text" value="${esc(s.phone)}"></div>
            <div><label class="field-label">العملة</label><input id="st-cur" type="text" value="${esc(s.currency)}"></div>
            <div style="grid-column:1/-1;"><label class="field-label">العنوان</label><input id="st-addr" type="text" value="${esc(s.address)}"></div>
            <div><label class="field-label">السجل التجاري</label><input id="st-cr" type="text" value="${esc(s.commercialReg || '')}"></div>
            <div><label class="field-label">البطاقة الضريبية</label><input id="st-tax" type="text" value="${esc(s.taxNumber || '')}"></div>
          </div>
          <div class="mt-2"><label class="field-label">شروط الفاتورة والضمان</label><textarea id="st-inv-terms" rows="3">${esc(s.invoiceTerms)}</textarea></div>
          <div class="mt-2"><label class="field-label">شروط عروض الأسعار والمقايسات</label><textarea id="st-qt-terms" rows="3">${esc(s.quoteTerms)}</textarea></div>
          <button class="btn btn-success mt-3" onclick="saveCompanySettings()">${icon('save', 15)} حفظ الإعدادات</button>
        </div>

        <div class="card card-pad">
          <h3 class="font-black text-base mb-2 flex items-center gap-2">${icon('smartphone', 18)} الربط مع الموبايل والعمل بدون نت (PWA)</h3>
          <p class="text-xs text-sub mb-3">افتح الرابط التالي من متصفح الموبايل على نفس شبكة الواي فاي، ثم اضغط <strong>تثبيت التطبيق</strong> ليحفظ الموبايل البيانات ويعمل أوفلاين ويزامن تلقائياً:</p>
          <div class="mb-3">
            <label class="field-label">اسم هذا الجهاز (يظهر في سجل المزامنة)</label>
            <div class="flex gap-2">
              <input id="sync-device-label" type="text" value="${esc(meta.deviceLabel || '')}" placeholder="مثال: كاشير المحل أو موبايل الإدارة">
              <button class="btn btn-ghost btn-sm" onclick="saveDeviceLabelSetting()">حفظ الاسم</button>
            </div>
          </div>
          <div id="mobile-lan-links" class="elevated p-2 text-xs mb-3">جاري فحص عناوين الشبكة المحلية...</div>
          <div class="flex flex-wrap gap-2">
            <button id="pwa-install-btn" class="btn btn-primary btn-sm" onclick="if(window.SyncEngine) SyncEngine.triggerInstallPwa()">${icon('smartphone', 14)} تثبيت التطبيق على الجهاز</button>
            <button class="btn btn-success btn-sm" onclick="if(window.SyncEngine) SyncEngine.shareBackupFile()">${icon('mail', 14)} مشاركة نسخة عبر Gmail / واتساب</button>
          </div>
        </div>

        <div class="card card-pad">
          <h3 class="font-black text-base mb-2 flex items-center gap-2">${icon('cloud', 18)} ربط CamTech السحابي (Supabase)</h3>
          <p class="text-xs text-muted mb-3">إعداد اتصال هذا الجهاز بحساب الشركة السحابي. استخدم مفتاح Publishable فقط؛ لا تضع service_role هنا.</p>
          <div class="grid grid-2 gap-2 mb-2">
            <div style="grid-column:1/-1;"><label class="field-label">رابط مشروع Supabase</label><input id="camtech-sb-url" type="url" dir="ltr" placeholder="https://xxxx.supabase.co"></div>
            <div style="grid-column:1/-1;"><label class="field-label">Publishable / anon key</label><input id="camtech-sb-key" type="password" dir="ltr" autocomplete="off" placeholder="sb_publishable_..."></div>
            <div><label class="field-label">البريد الإلكتروني</label><input id="camtech-sb-email" type="email" dir="ltr" autocomplete="username"></div>
            <div><label class="field-label">كلمة مرور الحساب</label><input id="camtech-sb-password" type="password" dir="ltr" autocomplete="current-password"></div>
          </div>
          <div class="flex flex-wrap gap-2 mb-2">
            <button class="btn btn-success btn-sm" onclick="camtechTenantConfigure()">حفظ واختبار الإعداد</button>
            <button class="btn btn-primary btn-sm" onclick="camtechTenantSignIn()">تسجيل الدخول</button>
            <button class="btn btn-ghost btn-sm" onclick="camtechTenantSignOut()">تسجيل الخروج</button>
          </div>
          <div class="border-t pt-3 mt-3">
            <label class="field-label">اسم الشركة لإنشاء مساحة جديدة</label>
            <div class="flex gap-2"><input id="camtech-sb-company" type="text" placeholder="اسم الشركة"><button class="btn btn-primary btn-sm" onclick="camtechTenantCreateCompany()">إنشاء شركة</button></div>
            <div class="flex flex-wrap gap-2 mt-2"><button class="btn btn-ghost btn-sm" onclick="camtechTenantLoadCompanies()">تحديث قائمة الشركات</button></div>
            <div id="camtech-tenant-companies" class="text-xs text-sub mt-2">لم يتم تحميل الشركات بعد.</div>
            <div class="border-t pt-3 mt-3">
              <label class="field-label">الشركة المحددة لإدارة الفروع</label>
              <select id="camtech-sb-company-select" class="w-full" onchange="camtechTenantSelectCompany(this.value)"><option value="">حمّل الشركات أولاً</option></select>
              <div class="grid grid-2 gap-2 mt-2">
                <div><label class="field-label">اسم الفرع الجديد</label><input id="camtech-sb-branch-name" type="text" placeholder="اسم الفرع"></div>
                <div><label class="field-label">كود الفرع</label><input id="camtech-sb-branch-code" type="text" dir="ltr" placeholder="BR-02"></div>
              </div>
              <div class="flex gap-2 mt-2"><button class="btn btn-primary btn-sm" onclick="camtechTenantCreateBranch()">إنشاء فرع</button><button class="btn btn-ghost btn-sm" onclick="camtechTenantLoadBranches()">تحديث الفروع</button></div>
              <div id="camtech-tenant-branches" class="text-xs text-sub mt-2">اختر شركة لعرض فروعها.</div>
              <div class="border-t pt-3 mt-3">
                <label class="field-label">الفرع المحدد لمعاينة المزامنة</label>
                <select id="camtech-sb-branch-select" class="w-full" onchange="window.camtechTenantSelectedBranchId=this.value"><option value="">اختر الفرع</option></select>
                <div class="flex flex-wrap gap-2 mt-2"><button class="btn btn-success btn-sm" onclick="camtechTenantPreviewSync()">معاينة اختلافات بيانات هذا الفرع</button><button class="btn btn-primary btn-sm" onclick="camtechTenantRunSync()">تنفيذ المزامنة الآمنة</button></div>
                <p class="text-xs text-muted mt-2">ترفع الإضافات، وتنزّل السجلات الجديدة، وتتعامل مع التعديلات وفق آخر خط أساس. تتوقف بالكامل عند أي تعارض غير محسوم. لا تستخدمها قبل مراجعة نسخة احتياطية.</p>
                <label class="text-xs text-sub flex items-start gap-2 mt-2"><input id="camtech-tenant-initial-upload-approval" type="checkbox" style="margin-top:2px;"> أوافق صراحةً على رفع بيانات هذا الجهاز إلى الشركة والفرع المحددين عند أول مزامنة. كل تثبيت سيظل مرتبطاً بفرع واحد.</label>
                <div id="camtech-tenant-sync-preview" class="text-xs text-sub mt-2">المعاينة لا تغيّر أي بيانات.</div>
              </div>
            </div>
          </div>
          <div id="camtech-tenant-status" class="text-xs text-sub mt-3" role="status">لم يتم اختبار اتصال Supabase من هذا الجهاز.</div>
        </div>

        </div>
      </div>

      <div class="flex flex-col gap-4">
        <div class="card card-pad">
          <div class="flex items-center justify-between gap-2 mb-2">
            <h3 class="font-black text-base flex items-center gap-2">${icon('save', 18)} النسخ الاحتياطي التلقائي (محلي طول العمر + Gmail)</h3>
            <button class="btn btn-primary btn-sm" onclick="if(typeof runDailyAutoSnapshot==='function'){runDailyAutoSnapshot(true).then(ok=>{refreshCurrentView();showToast(ok?'تم حفظ نسخة احتياطية مشفرة الآن':'تعذر حفظ النسخة الاحتياطية',ok?'success':'error');});}">${icon('save', 14)} حفظ لقطة الآن</button>
          </div>
          <p class="text-xs text-muted mb-3">يحفظ البرنامج بياناتك محلياً + لقطات يومية على جهازك (يُحتفظ بآخر 7 نسخ فقط). النسخ إلى Gmail يرسل ملف قاعدة البيانات كاملاً كمرفق إلى البريد المرتبط، ولا يبدأ تلقائياً إلا بعد موافقتك الصريحة.</p>
          <label class="elevated p-2 mb-3 text-xs flex items-center gap-2" style="cursor:pointer;">
            <input type="checkbox" ${localStorage.getItem('camtech_gmail_auto_consent_v1') === '1' ? 'checked' : ''} onchange="setGmailAutoBackupConsent(this.checked)">
            أوافق على إرسال نسخة من قاعدة بيانات CamTech كاملة تلقائياً إلى حساب Gmail المرتبط بعد كل تعديل عند توفر الإنترنت.
          </label>
          <div class="elevated p-2 mb-3 text-xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong>النسخ التلقائي لـ Gmail العميل:</strong>
              <span>${localStorage.getItem('camtech_gmail_oauth_email_v1') ? '🟢 مربوط بـ ' + esc(localStorage.getItem('camtech_gmail_oauth_email_v1')) : '⚪ غير مربوط بعد'}</span>
            </div>
            <div class="flex gap-2">
              <button class="btn btn-primary btn-sm" onclick="if(typeof connectClientGmail==='function') connectClientGmail(false)">${localStorage.getItem('camtech_gmail_oauth_email_v1') ? 'تغيير / تجديد Gmail' : 'ربط حساب Gmail'}</button>
              ${localStorage.getItem('camtech_gmail_oauth_email_v1') ? '<button class="btn btn-success btn-sm" onclick="flushGmailAutoBackup(true)">إرسال الآن</button><button class="btn btn-ghost btn-sm" onclick="disconnectClientGmail()">فصل</button>' : ''}
            </div>
          </div>
          <div class="flex flex-wrap gap-2 mb-3">
            <button class="btn btn-success btn-sm" onclick="if(typeof markExternalBackupDone==='function') markExternalBackupDone(); if(window.SyncEngine) SyncEngine.shareBackupFile();">${icon('mail', 14)} إرسال نسخة لواتساب / Gmail</button>
            <button class="btn btn-primary btn-sm" onclick="exportDbJson()">تنزيل نسخة (JSON)</button>
            <label class="btn btn-ghost btn-sm" style="cursor:pointer;">استيراد من أي برنامج (Excel / CSV / JSON / XML)<input type="file" accept=".json,.csv,.xlsx,.xls,.xml,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/xml,application/xml" style="display:none;" onchange="importDbJson(event)"></label>
          </div>
          <div class="table-wrap" style="max-height:170px;overflow-y:auto;">
            <table class="data-table">
              <thead><tr><th>التاريخ</th><th>الأصناف</th><th>الفواتير</th><th>استرجاع</th></tr></thead>
              <tbody>
                ${(typeof getAutoSnapshots === 'function' ? getAutoSnapshots() : []).map(s => `
                  <tr>
                    <td class="text-xs font-bold">${esc(s.date)}</td>
                    <td class="text-xs">${s.itemsCount || 0}</td>
                    <td class="text-xs">${s.invoicesCount || 0}</td>
                    <td><button class="btn btn-ghost btn-sm" onclick="restoreAutoSnapshot('${esc(s.date)}')">استرجاع</button></td>
                  </tr>
                `).join('') || '<tr><td colspan="4" class="text-muted text-center p-2 text-xs">يتم إنشاء أول نسخة تلقائية مع استخدام البرنامج</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <details class="card card-pad">
          <summary style="cursor:pointer;font-weight:800;font-size:14px;">إعدادات المزامنة المتقدمة والسحابة (اختياري للمتخصصين)</summary>
          <div class="flex flex-col gap-4 mt-3">
        <div class="card card-pad">
          <div class="flex items-center justify-between gap-2 mb-3">
            <h3 class="font-black text-base flex items-center gap-2">${icon('sync', 18)} حالة الحفظ والمزامنة الثلاثية</h3>
            <button class="btn btn-primary btn-sm" onclick="runFullSyncNow()">${icon('sync', 14)} مزامنة شاملة الآن</button>
          </div>
          <div id="sync-status-overview" class="grid grid-2 gap-2 text-xs mb-3">
            <div class="elevated p-2">
              <div class="text-muted">حالة الإنترنت</div>
              <div class="font-bold mt-1">${navigator.onLine ? '🟢 متصل بالإنترنت' : '🟡 أوفلاين (بدون نت)'}</div>
            </div>
            <div class="elevated p-2">
              <div class="text-muted">سيرفر الكمبيوتر</div>
              <div class="font-bold mt-1">${APP.serverOnline ? '🟢 متصل بالكمبيوتر' : '🟡 غير متصل (حفظ محلي)'}</div>
            </div>
            <div class="elevated p-2">
              <div class="text-muted">بيانات في انتظار السيرفر</div>
              <div class="font-bold mt-1">${meta.dirtyServer ? '🟠 نعم (ستُرفع تلقائياً)' : '🟢 لا (مزامن)'}</div>
            </div>
            <div class="elevated p-2">
              <div class="text-muted">بيانات في انتظار السحابة</div>
              <div class="font-bold mt-1">${meta.dirtyCloud ? '🟠 نعم (عند توفر النت)' : '🟢 لا (مزامن)'}</div>
            </div>
          </div>

          <h4 class="font-bold text-sm mb-2 flex items-center gap-2">${icon('cloud', 16)} مزامنة حساب جوجل (Google Drive + الجيميل)</h4>
          <p class="text-xs text-muted mb-2">تربط الكمبيوتر والموبايل بنفس قاعدة البيانات عبر حساب جوجل الخاص بك، وتزامن تلقائياً بمجرد توفر الإنترنت.</p>
          <div class="flex flex-col gap-2 mb-3">
            <div>
              <label class="field-label">رابط سحابة جوجل (Apps Script Web App URL)</label>
              <input id="sync-cloud-url" type="url" dir="ltr" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(meta.cloudUrl || '')}">
            </div>
            <div class="grid grid-2 gap-2">
              <div>
                <label class="field-label">كلمة سر المزامنة (اختياري)</label>
                <input id="sync-cloud-key" type="password" dir="ltr" placeholder="مثال: secutech2026" value="${esc(meta.cloudKey || '')}">
              </div>
              <div class="flex items-end pb-1">
                <label class="flex items-center gap-2 text-xs font-bold" style="cursor:pointer;">
                  <input id="sync-cloud-auto" type="checkbox" ${meta.autoCloudSync !== false ? 'checked' : ''}>
                  <span>مزامنة تلقائية عند توفر النت</span>
                </label>
              </div>
            </div>
          </div>
          <div class="flex flex-wrap gap-2 mb-2">
            <button class="btn btn-success btn-sm" onclick="saveCloudSyncSettings()">${icon('save', 14)} حفظ إعدادات جوجل</button>
            <button class="btn btn-ghost btn-sm" onclick="testCloudSyncConnection()">${icon('check', 14)} اختبار الاتصال</button>
            <button class="btn btn-primary btn-sm" onclick="triggerCloudSyncMode('sync')">${icon('sync', 14)} مزامنة الآن</button>
            <button class="btn btn-ghost btn-sm" onclick="triggerCloudSyncMode('push')">رفع لجوجل</button>
            <button class="btn btn-ghost btn-sm" onclick="triggerCloudSyncMode('pull')">سحب من جوجل</button>
            <button class="btn btn-ghost btn-sm" onclick="openAppsScriptSetupModal()">كود وخطوات الربط</button>
          </div>
          <div id="cloud-sync-status-line" class="text-xs text-sub"></div>
        </div>

        <div class="card card-pad">
          <h3 class="font-black text-base mb-2 flex items-center gap-2">${icon('mail', 18)} إرسال نسخة احتياطية إلى بريد Gmail مباشرة</h3>
          <p class="text-xs text-muted mb-2">يرسل السيرفر نسخة احتياطية كاملة (ملف JSON) إلى صندوق بريد الجيميل الخاص بك يدوياً أو تلقائياً عند توفر الإنترنت.</p>
          <div class="grid grid-2 gap-2 mb-2">
            <div>
              <label class="field-label">حساب Gmail المُرسِل</label>
              <input id="gmail-user" type="email" dir="ltr" placeholder="yourname@gmail.com">
            </div>
            <div>
              <label class="field-label">كلمة مرور التطبيقات (App Password)</label>
              <input id="gmail-pass" type="password" dir="ltr" placeholder="16 حرف بدون مسافات">
            </div>
            <div>
              <label class="field-label">إرسال النسخة إلى (اختياري)</label>
              <input id="gmail-to" type="email" dir="ltr" placeholder="نفس الإيميل افتراضياً">
            </div>
            <div>
              <label class="field-label">إرسال تلقائي كل (ساعة)</label>
              <div class="flex items-center gap-2">
                <input id="gmail-auto" type="checkbox">
                <input id="gmail-hours" type="number" min="1" max="720" value="24" style="max-width:90px;">
              </div>
            </div>
          </div>
          <div class="flex flex-wrap gap-2 mb-2">
            <button class="btn btn-success btn-sm" onclick="saveGmailBackupSettings()">${icon('save', 14)} حفظ إعدادات الجيميل</button>
            <button class="btn btn-ghost btn-sm" onclick="testGmailSmtpConnection()">${icon('check', 14)} اختبار اتصال Gmail</button>
            <button class="btn btn-primary btn-sm" onclick="sendGmailBackupNow()">${icon('mail', 14)} إرسال نسخة للجيميل الآن</button>
          </div>
          <div id="gmail-sync-status-line" class="text-xs text-sub"></div>
        </div>

        <div class="card card-pad">
          <h3 class="font-black text-base mb-2 flex items-center gap-2">${icon('chart', 18)} سجل نشاط المزامنة (آخر 10 عمليات)</h3>
          <div class="table-wrap" style="max-height:190px;overflow-y:auto;">
            <table class="data-table">
              <thead><tr><th>الوقت</th><th>الجهاز</th><th>الوجهة</th><th>العملية</th><th>التفاصيل</th></tr></thead>
              <tbody>
                ${logs.slice(0, 10).map(l => `
                  <tr>
                    <td class="text-xs">${esc((l.at || '').slice(11, 19))}</td>
                    <td class="text-xs">${esc(l.device)}</td>
                    <td class="text-xs font-bold">${esc(l.target)}</td>
                    <td><span class="badge ${l.status === 'error' ? 'badge-red' : 'badge-green'}">${esc(l.action)}</span></td>
                    <td class="text-xs text-sub">${esc(l.detail)}</td>
                  </tr>
                `).join('') || '<tr><td colspan="5" class="text-muted text-center p-3">لا توجد عمليات مزامنة مسجلة بعد</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card card-pad">
          <h3 class="font-black text-base mb-3 flex items-center gap-2">${icon('save', 18)} النسخ الاحتياطي على الكمبيوتر والاسترجاع</h3>
          <div class="flex flex-wrap gap-2 mb-3">
            <button class="btn btn-primary btn-sm" onclick="createServerBackupNow()">نسخة احتياطية على الكمبيوتر</button>
            <button class="btn btn-ghost btn-sm" onclick="if(window.SyncEngine) SyncEngine.linkLocalBackupFile()">ربط ملف حفظ تلقائي</button>
            <button class="btn btn-success btn-sm" onclick="exportDbJson()">تصدير ملف JSON</button>
            <label class="btn btn-ghost btn-sm" style="cursor:pointer;">استيراد من أي برنامج (Excel / CSV / JSON / XML)<input type="file" accept=".json,.csv,.xlsx,.xls,.xml,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/xml,application/xml" style="display:none;" onchange="importDbJson(event)"></label>
            <button class="btn btn-danger btn-sm" onclick="resetDemoDatabase()">تصفير لبيانات البداية</button>
          </div>
          <div id="server-backups-list" class="text-xs text-sub">جاري تحميل قائمة النسخ الاحتياطية...</div>
        </div>
          </div>
        </details>
      </div>
    </div>
  `;
  loadServerBackupsList();
  loadSyncSettingsPanel();
};

window.saveDeviceLabelSetting = function () {
  const label = (document.getElementById('sync-device-label')?.value || '').trim();
  if (!label) return showToast('أدخل اسماً للجهاز', 'error');
  if (window.SyncEngine) {
    SyncEngine.saveMeta({ deviceLabel: label });
    SyncEngine.updateSyncBadges();
  }
  showToast(`تم تسمية الجهاز: ${label}`, 'success');
};

window.testCloudSyncConnection = async function () {
  if (!window.SyncEngine) return;
  const url = (document.getElementById('sync-cloud-url')?.value || '').trim();
  const key = (document.getElementById('sync-cloud-key')?.value || '').trim();
  showToast('جاري اختبار الاتصال بسحابة جوجل...', 'info');
  try {
    const res = await SyncEngine.testCloudConnection(url, key);
    showToast(`الاتصال بسحابة جوجل ناجح (${res.latencyMs}ms)`, 'success');
    refreshCurrentView();
  } catch (err) {
    showToast(err.message || 'فشل الاتصال بسحابة جوجل', 'error');
  }
};

window.testGmailSmtpConnection = async function () {
  const gmailUser = (document.getElementById('gmail-user')?.value || '').trim();
  const gmailAppPassword = (document.getElementById('gmail-pass')?.value || '').trim();
  showToast('جاري اختبار اتصال Gmail SMTP...', 'info');
  try {
    const res = await fetch('/api/gmail/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gmailUser, gmailAppPassword })
    });
    const json = await res.json();
    if (res.ok && json.success) showToast(json.message, 'success');
    else showToast(json.error || 'فشل الاتصال بـ Gmail', 'error');
  } catch (_) {
    showToast('تعذر الاتصال بسيرفر الكمبيوتر', 'error');
  }
};

window.saveCompanySettings = function () {
  const s = APP.db.settings;
  s.companyName = document.getElementById('st-name').value.trim();
  s.tagline = document.getElementById('st-tag').value.trim();
  s.phone = document.getElementById('st-phone').value.trim();
  s.currency = document.getElementById('st-cur').value.trim() || 'ج.م';
  s.address = document.getElementById('st-addr').value.trim();
  s.commercialReg = document.getElementById('st-cr').value.trim();
  s.taxNumber = document.getElementById('st-tax').value.trim();
  s.invoiceTerms = document.getElementById('st-inv-terms').value;
  s.quoteTerms = document.getElementById('st-qt-terms').value;
  saveDb(true);
  updateHeaderMeta();
  showToast('تم حفظ إعدادات الشركة', 'success');
};

window.loadServerBackupsList = async function () {
  const el = document.getElementById('server-backups-list');
  if (!el) return;
  try {
    const res = await fetch('/api/backups');
    if (!res.ok) throw new Error();
    const data = await res.json();
    const list = data.backups || [];
    el.innerHTML = list.length
      ? list.slice(0, 8).map(b => `
          <div class="flex items-center justify-between py-1" style="border-bottom:1px solid var(--border-soft);">
            <span>${esc(b.name)} (${Math.round(b.size / 1024)} KB)</span>
            <button class="btn btn-ghost btn-sm" onclick="restoreServerBackup(${jsArg(b.name)})">استرجاع</button>
          </div>
        `).join('')
      : 'لا توجد نسخ احتياطية محفوظة على السيرفر بعد.';
  } catch (_) {
    el.textContent = 'السيرفر المحلي غير متصل حالياً — يمكنك استخدام التصدير والاستيراد عبر ملف JSON.';
  }
};

window.createServerBackupNow = async function () {
  try {
    await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: APP.db }) });
    const res = await fetch('/api/backup', { method: 'POST' });
    const json = await res.json();
    if (json.success) {
      showToast(`تم إنشاء النسخة: ${json.fileName}`, 'success');
      loadServerBackupsList();
    } else showToast(json.error || 'تعذر إنشاء النسخة', 'error');
  } catch (_) {
    showToast('تعذر الاتصال بالسيرفر', 'error');
  }
};

window.restoreServerBackup = function (fileName) {
  openConfirmModal(
    'استرجاع نسخة احتياطية',
    `هل تريد استرجاع النسخة الاحتياطية (${fileName})؟ سيتم استبدال البيانات الحالية.`,
    async () => {
      try {
        const res = await fetch('/api/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fileName }) });
        const json = await res.json();
        if (json.success && json.data) {
          APP.db = json.data;
          if (window.SyncEngine) await SyncEngine.saveLocalDb(APP.db, false);
          else localStorage.setItem('secutech_erp_db_v1', JSON.stringify(APP.db));
          refreshCurrentView();
          showToast('تم استرجاع قاعدة البيانات بنجاح', 'success');
        }
      } catch (_) {
        showToast('فشل استرجاع النسخة', 'error');
      }
    }
  );
};

window.copyTextValue = async function (text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('تم النسخ بنجاح', 'success');
  } catch (_) {
    openInputModal('نسخ النص', 'انسخ النص التالي:', text, () => {}, 'text');
  }
};

window.loadSyncSettingsPanel = async function () {
  const lanBox = document.getElementById('mobile-lan-links');
  const cloudStatusEl = document.getElementById('cloud-sync-status-line');
  const gmailStatusEl = document.getElementById('gmail-sync-status-line');

  const meta = window.SyncEngine ? SyncEngine.getMeta() : {};
  if (cloudStatusEl) {
    const lastSync = meta.lastCloudSyncAt ? meta.lastCloudSyncAt.slice(0, 19).replace('T', ' ') : 'لم تتم بعد';
    cloudStatusEl.textContent = `آخر مزامنة سحابية: ${lastSync}${meta.lastCloudStatus ? ' — ' + meta.lastCloudStatus : ''}`;
  }

  try {
    const healthRes = await fetch('/api/health', { cache: 'no-store' });
    if (healthRes.ok) {
      const h = await healthRes.json();
      if (lanBox) {
        const ips = Array.isArray(h.lanIps) ? h.lanIps : [];
        if (ips.length) {
          lanBox.innerHTML = ips.map(ip => {
            const url = `http://${ip}:${h.port}`;
            return `
              <div class="flex items-center justify-between gap-2 py-1">
                <a href="${esc(url)}" target="_blank" dir="ltr" class="font-bold" style="color:var(--accent);text-decoration:none;">${esc(url)}</a>
                <button class="btn btn-ghost btn-sm" onclick="copyTextValue(${jsArg(url)})">نسخ للموبايل</button>
              </div>
            `;
          }).join('');
        } else {
          lanBox.textContent = `السيرفر يعمل محلياً على: http://localhost:${h.port} (وصّل الكمبيوتر بالواي فاي ليظهر رابط الموبايل)`;
        }
      }
    } else if (lanBox) {
      lanBox.textContent = 'تعمل حالياً من نسخة الموبايل/المتصفح الأوفلاين.';
    }
  } catch (_) {
    if (lanBox) lanBox.textContent = 'تعمل حالياً بدون اتصال بسيرفر الكمبيوتر — البيانات تُحفظ محلياً وتُزامن عند الاتصال.';
  }

  try {
    const cfgRes = await fetch('/api/sync-config', { cache: 'no-store' });
    if (cfgRes.ok) {
      const json = await cfgRes.json();
      const cfg = json.config || {};
      const urlEl = document.getElementById('sync-cloud-url');
      const keyEl = document.getElementById('sync-cloud-key');
      const autoEl = document.getElementById('sync-cloud-auto');
      if (urlEl && cfg.cloudUrl) urlEl.value = cfg.cloudUrl;
      if (keyEl && cfg.hasCloudKey) keyEl.placeholder = '•••••••• (محفوظة ومشفرة)';
      if (autoEl) autoEl.checked = cfg.autoCloudSync !== false;

      const gmUser = document.getElementById('gmail-user');
      const gmPass = document.getElementById('gmail-pass');
      const gmTo = document.getElementById('gmail-to');
      const gmAuto = document.getElementById('gmail-auto');
      const gmHours = document.getElementById('gmail-hours');
      if (gmUser) gmUser.value = cfg.gmailUser || '';
      if (gmPass && cfg.hasGmailAppPassword) gmPass.placeholder = '•••••••••••••• (محفوظة ومشفرة)';
      if (gmTo) gmTo.value = cfg.gmailRecipient || '';
      if (gmAuto) gmAuto.checked = Boolean(cfg.autoGmailBackup);
      if (gmHours) gmHours.value = cfg.gmailIntervalHours || 24;

      if (cloudStatusEl) {
        const t = cfg.lastCloudSyncAt ? cfg.lastCloudSyncAt.slice(0, 19).replace('T', ' ') : 'لم تتم بعد';
        cloudStatusEl.textContent = `آخر مزامنة سحابية: ${t}${cfg.lastCloudStatus ? ' — ' + cfg.lastCloudStatus : ''}`;
      }
      if (gmailStatusEl) {
        const gt = cfg.lastGmailSentAt ? cfg.lastGmailSentAt.slice(0, 19).replace('T', ' ') : 'لم يُرسل بعد';
        gmailStatusEl.textContent = `آخر نسخة على الجيميل: ${gt}${cfg.lastGmailStatus ? ' — ' + cfg.lastGmailStatus : ''}`;
      }
    }
  } catch (_) {
    if (gmailStatusEl) gmailStatusEl.textContent = 'إرسال Gmail SMTP يعمل عند الاتصال بسيرفر الكمبيوتر — من الموبايل استخدم زر "مشاركة نسخة عبر Gmail".';
  }
};

window.saveCloudSyncSettings = async function () {
  const cloudUrl = (document.getElementById('sync-cloud-url')?.value || '').trim();
  const cloudKey = (document.getElementById('sync-cloud-key')?.value || '').trim();
  const autoCloudSync = Boolean(document.getElementById('sync-cloud-auto')?.checked);

  if (window.SyncEngine) {
    const metaPatch = { cloudUrl, autoCloudSync };
    if (cloudKey) metaPatch.cloudKey = cloudKey;
    SyncEngine.saveMeta(metaPatch);
  }
  try {
    const payload = { cloudUrl, autoCloudSync };
    if (cloudKey) payload.cloudKey = cloudKey;
    const res = await fetch('/api/sync-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) showToast('تم حفظ إعدادات سحابة جوجل على الكمبيوتر والجهاز', 'success');
    else showToast('تم الحفظ محلياً (السيرفر غير متصل)', 'warning');
  } catch (_) {
    showToast('تم الحفظ على هذا الجهاز — سيتم مزامنته مع الكمبيوتر لاحقاً', 'info');
  }
  loadSyncSettingsPanel();
  if (window.SyncEngine) SyncEngine.updateSyncBadges();
};

window.triggerCloudSyncMode = async function (mode) {
  if (!window.SyncEngine) return;
  await saveCloudSyncSettings();
  await SyncEngine.syncWithCloud(mode, { silent: false });
  refreshCurrentView();
};

window.runFullSyncNow = async function () {
  if (!window.SyncEngine) return;
  const res = await SyncEngine.syncAll({ silent: false });
  if (res && res.ok) {
    showToast('اكتملت المزامنة الشاملة', 'success');
  }
  refreshCurrentView();
};

window.saveGmailBackupSettings = async function () {
  const gmailUser = (document.getElementById('gmail-user')?.value || '').trim();
  const gmailAppPassword = (document.getElementById('gmail-pass')?.value || '').trim();
  const gmailRecipient = (document.getElementById('gmail-to')?.value || '').trim();
  const autoGmailBackup = Boolean(document.getElementById('gmail-auto')?.checked);
  const gmailIntervalHours = Math.max(1, num(document.getElementById('gmail-hours')?.value || 24));

  try {
    const res = await fetch('/api/sync-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gmailUser, gmailAppPassword, gmailRecipient, autoGmailBackup, gmailIntervalHours })
    });
    if (res.ok) {
      showToast('تم حفظ وتشفير إعدادات بريد Gmail بنجاح', 'success');
      loadSyncSettingsPanel();
    } else {
      showToast('تعذر حفظ الإعدادات على السيرفر', 'error');
    }
  } catch (_) {
    showToast('يجب الاتصال بسيرفر الكمبيوتر لحفظ إعدادات Gmail SMTP', 'error');
  }
};

window.sendGmailBackupNow = async function () {
  const gmailUser = (document.getElementById('gmail-user')?.value || '').trim();
  const gmailAppPassword = (document.getElementById('gmail-pass')?.value || '').trim();
  if (gmailUser || gmailAppPassword) {
    await saveGmailBackupSettings();
  }
  showToast('جاري إرسال النسخة الاحتياطية إلى Gmail...', 'info');
  try {
    if (APP.db) {
      await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: APP.db }) });
    }
    const res = await fetch('/api/gmail/send-backup', { method: 'POST' });
    const json = await res.json();
    if (res.ok && json.success) {
      showToast(`تم إرسال النسخة الاحتياطية إلى ${json.to} بنجاح`, 'success');
      loadSyncSettingsPanel();
    } else {
      showToast(json.error || 'تعذر الإرسال إلى Gmail', 'error');
    }
  } catch (_) {
    showToast('تعذر الاتصال بسيرفر الكمبيوتر لإرسال البريد', 'error');
  }
};

window.openAppsScriptSetupModal = function () {
  const code = window.SyncEngine ? SyncEngine.getAppsScriptCode() : '';
  openModal('ربط البرنامج بحساب جوجل (Drive + Gmail) مجاناً في دقيقتين', `
    <div class="text-xs flex flex-col gap-2 mb-3">
      <div class="elevated p-2"><strong>1.</strong> افتح <a href="https://script.google.com" target="_blank" style="color:var(--accent);">https://script.google.com</a> وسجل الدخول بحساب الـ Gmail الخاص بك ثم اضغط <strong>New Project</strong>.</div>
      <div class="elevated p-2"><strong>2.</strong> امسح الكود الموجود والصق الكود التالي. <strong>غيّر قيمة <code>SYNC_KEY</code> إلى كلمة سر طويلة وعشوائية (32 حرفاً أو أكثر) واستخدم نفس القيمة في إعدادات CamTech.</strong> لن تعمل المزامنة إذا تركت القيمة الافتراضية.</div>
      <textarea id="apps-script-code-box" rows="10" dir="ltr" readonly style="font-family:monospace;font-size:11px;">${esc(code)}</textarea>
      <div><button class="btn btn-primary btn-sm" onclick="copyTextValue(document.getElementById('apps-script-code-box').value)">نسخ الكود</button></div>
      <div class="elevated p-2"><strong>3.</strong> من الأعلى اضغط <strong>Deploy → New deployment</strong> ثم اختر النوع <strong>Web app</strong>:
        <br>• Execute as: <strong>Me (حسابك)</strong>
        <br>• Who has access: <strong>Anyone (أي شخص يملك الرابط)</strong>
        <br>ثم اضغط <strong>Deploy</strong> ووافق على الصلاحيات (Drive + Gmail).</div>
      <div class="elevated p-2"><strong>4.</strong> انسخ رابط <strong>Web app URL</strong> والصقه في خانة <strong>رابط سحابة جوجل</strong>، واكتب نفس كلمة السر في خانة مفتاح المزامنة ثم اضغط حفظ. إذا كان لديك سكربت منشور من إصدار سابق، حدّث الكود ثم اختر <strong>Deploy → Manage deployments → Edit → New version → Deploy</strong> حتى يعمل سحب البيانات عبر POST بدلاً من وضع المفتاح في الرابط.</div>
    </div>
  `, `<button class="btn btn-ghost" onclick="closeModal()">إغلاق</button>`, 'lg');
};

window.exportDbJson = async function () {
  try {
    if (!window.SyncEngine || !SyncEngine.isDatabaseVaultReady()) throw new Error('خزنة قاعدة البيانات غير مفتوحة.');
    const envelope = await SyncEngine.encryptBackupEnvelope(APP.db);
    const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `camtech_encrypted_backup_${todayYmd()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (typeof markExternalBackupDone === 'function') markExternalBackupDone();
    showToast('تم إنشاء نسخة احتياطية مشفرة. استخدم كلمة المرور الرئيسية لاستعادتها.', 'success');
  } catch (err) { showToast('تعذر إنشاء النسخة المشفرة: ' + err.message, 'error'); }
};

// استيراد مرن من أنظمة ERP/POS الأخرى: JSON كامل أو CSV مُصدّر من Excel.
const IMPORT_COLLECTION_ALIASES = {
  items: ['items','item','products','product','inventory','stock','الأصناف','الصنف','المنتجات','المنتج','المخزون','اصناف','منتجات'],
  customers: ['customers','customer','clients','client','العملاء','العميل','عملاء','زبائن'],
  suppliers: ['suppliers','supplier','vendors','vendor','الموردين','المورد','الموردون'],
  invoices: ['invoices','invoice','sales','sale','salesinvoices','الفواتير','فواتير','المبيعات','فاتورة'],
  purchases: ['purchases','purchase','purchaseinvoices','المشتريات','فواتيرالشراء'],
  expenses: ['expenses','expense','المصروفات','المصروفات','مصروفات'],
  projects: ['projects','project','jobs','ال projects','المشاريع','المشروع','التركيبات','التركيب'],
  technicians: ['technicians','technician','employees','staff','الفنيين','الفنيون','الفنيين','الموظفين'],
  maintenanceTickets: ['maintenancetickets','maintenance','tickets','servicetickets','الصيانة','بلاغاتالصيانة','أوامرالصيانة'],
  quotations: ['quotations','quotation','quotes','estimates','عروضالأسعار','عروضاسعار','مقايسات','مقايسة'],
  accounts: ['accounts','account','الحسابات','الحساب'],
  treasuryTx: ['treasurytx','transactions','cashtransactions','حركةالخزينة','حركاتالخزينة','القيود'],
  serialRegistry: ['serialregistry','serials','serialnumbers','السيريالات','الأرقامالمسلسلة'],
  bundles: ['bundles','packages','الباقات','الباقة'],
  amcContracts: ['amccontracts','contracts','عقودالصيانة','العقود']
};
function importKeyNorm(value) {
  return String(value == null ? '' : value).toLowerCase().replace(/[\s_\-./\\:،؛()[\]{}]+/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
}
function identifyImportCollection(key) {
  const n = importKeyNorm(key);
  for (const [collection, aliases] of Object.entries(IMPORT_COLLECTION_ALIASES)) {
    if (aliases.some(a => importKeyNorm(a) === n)) return collection;
  }
  return null;
}
function parseImportCsv(text) {
  const first = String(text).split(/\r?\n/, 1)[0] || '';
  const delimiter = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = []; let cell = ''; let quoted = false;
  const input = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '"' && quoted && input[i + 1] === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === delimiter && !quoted) { row.push(cell); cell = ''; }
    else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && input[i + 1] === '\n') i++;
      row.push(cell); if (row.some(v => String(v).trim())) rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  row.push(cell); if (row.some(v => String(v).trim())) rows.push(row);
  if (rows.length < 2) throw new Error('ملف CSV لا يحتوي على صفوف بيانات');
  const headers = rows.shift().map(h => String(h).trim());
  return rows.map(values => Object.fromEntries(headers.map((h, i) => [h, values[i] == null ? '' : values[i].trim()])));
}
function normalizeImportedRow(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return row;
  const out = { ...row };
  const aliases = {
    id: ['id','code','رقم','الكود','كود','رقمالصنف','رقمالعميل','رقمالفاتورة'],
    name: ['name','title','customername','suppliername','productname','اسم','الاسم','اسم العميل','اسم الصنف','اسم المورد','البيان'],
    phone: ['phone','mobile','telephone','tel','الهاتف','الموبايل','رقمالهاتف','التليفون'],
    address: ['address','العنوان'],
    balance: ['balance','الرصيد','رصيد'],
    price: ['price','sellingprice','unitprice','سعر','سعرالبيع','سعرالوحدة'],
    cost: ['cost','purchaseprice','سعرالشراء','التكلفة'],
    quantity: ['quantity','qty','stock','الكمية','الكميه','الرصيدالمخزني'],
    sku: ['sku','itemcode','productcode','كودالصنف','كودالمنتج'],
    barcode: ['barcode','باركود'],
    notes: ['notes','note','ملاحظات','ملاحظة'],
    date: ['date','createdat','التاريخ','تاريخ'],
    total: ['total','grandtotal','amount','الإجمالي','الاجمالي','المبلغ'],
    customerId: ['customerid','clientid','كودالعميل','رقمالعميل'],
    supplierId: ['supplierid','vendorid','كودالمورد','رقمالمورد']
  };
  const existing = new Set(Object.keys(out).map(importKeyNorm));
  for (const [target, names] of Object.entries(aliases)) {
    if (out[target] != null || existing.has(importKeyNorm(target))) continue;
    const found = Object.keys(row).find(k => names.some(a => importKeyNorm(a) === importKeyNorm(k)));
    if (found != null) out[target] = row[found];
  }
  for (const key of ['price','cost','quantity','balance','total']) {
    if (out[key] != null && out[key] !== '') {
      const n = Number(String(out[key]).replace(/[,،]/g, '').replace(/[^0-9.-]/g, ''));
      if (Number.isFinite(n)) out[key] = n;
    }
  }
  return out;
}
function mergeImportedRows(current, incoming) {
  const result = Array.isArray(current) ? current.slice() : [];
  const index = new Map();
  const keyOf = item => {
    if (!item || typeof item !== 'object') return 'v:' + String(item);
    if (item.id != null && String(item.id).trim()) return 'id:' + String(item.id).trim().toLowerCase();
    for (const field of ['sku','barcode','invoiceNo','number','phone']) {
      if (item[field] != null && String(item[field]).trim()) return field + ':' + String(item[field]).trim().toLowerCase();
    }
    return null;
  };
  result.forEach((item, i) => { const k = keyOf(item); if (k) index.set(k, i); });
  let added = 0, updated = 0;
  for (const raw of incoming) {
    const item = normalizeImportedRow(raw);
    const k = keyOf(item);
    if (k && index.has(k)) {
      const at = index.get(k);
      result[at] = { ...result[at], ...item };
      updated++;
    } else {
      result.push(item);
      if (k) index.set(k, result.length - 1);
      added++;
    }
  }
  return { rows: result, added, updated };
}
function parseImportXml(text) {
  const doc = new DOMParser().parseFromString(String(text), 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('ملف XML غير صالح');
  const nodes = [...doc.documentElement.children];
  if (!nodes.length) throw new Error('ملف XML لا يحتوي على سجلات');
  return nodes.map(node => {
    const row = {};
    [...node.children].forEach(child => { row[child.tagName] = child.textContent || ''; });
    return row;
  });
}
function inferImportCollection(rows, fallbackName = '') {
  const headers = Object.keys((rows && rows[0]) || {}).map(importKeyNorm);
  const text = headers.join(' ') + ' ' + importKeyNorm(fallbackName);
  const rules = [
    ['customers', /اسمالعميل|رقمالعميل|customername|clientname|customerid/],
    ['items', /اسمالصنف|كودالصنف|باركود|سعرالبيع|productname|itemcode|sku/],
    ['suppliers', /اسمالمورد|رقمالمورد|suppliername|vendorname/],
    ['invoices', /رقمالفاتوره|تاريخالفاتوره|اجماليالفاتوره|invoiceno|invoice number/],
    ['projects', /اسمالمشروع|كودالمشروع|projectname/],
    ['maintenanceTickets', /رقمالبلاغ|بلاغالصيانه|maintenanceticket/],
    ['technicians', /اسمالفني|رقمالفني|technicianname/],
    ['expenses', /بندالمصروف|نوعالمصروف|expense/],
    ['purchases', /فاتورهالشراء|رقمالشراء|purchaseinvoice/]
  ];
  const found = rules.find(([, pattern]) => pattern.test(text));
  return found ? found[0] : identifyImportCollection(fallbackName);
}
window.importDbJson = function (ev) {
  const input = ev && ev.target;
  const file = input && input.files && input.files[0];
  if (!file) return;
  const resetPicker = () => { if (input) input.value = ''; };
  const reader = new FileReader();
  reader.onerror = () => { showToast('تعذر قراءة الملف', 'error'); resetPicker(); };
  reader.onload = async () => {
    try {
      let parsed;
      const isExcel = /\.xlsx?$/i.test(file.name);
      const isXml = /\.xml$/i.test(file.name);
      const isCsv = /\.csv$/i.test(file.name) || /text\/csv/i.test(file.type);
      if (isExcel) {
        if (!window.XLSX) throw new Error('مكتبة Excel لم تُحمّل. تحقق من الإنترنت ثم أعد المحاولة.');
        const workbook = XLSX.read(reader.result, { type: 'array', cellDates: true });
        parsed = {};
        for (const sheetName of workbook.SheetNames) {
          const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '', raw: false });
          if (rows.length) {
            const collection = inferImportCollection(rows, sheetName);
            parsed[collection || sheetName] = rows;
          }
        }
        if (!Object.keys(parsed).length) throw new Error('ملف Excel لا يحتوي على صفوف بيانات');
      } else if (isXml) {
        const rows = parseImportXml(reader.result);
        const collection = inferImportCollection(rows, file.name);
        if (!collection) throw new Error('تعذر تحديد نوع جدول XML من أسماء الأعمدة. استخدم ملف Excel أو CSV بعناوين واضحة.');
        parsed = { [collection]: rows };
      } else if (isCsv) {
        const rows = parseImportCsv(reader.result);
        const headerText = Object.keys(rows[0] || {}).join(' ') + ' ' + file.name;
        const candidates = Object.keys(IMPORT_COLLECTION_ALIASES).map(k => ({ key: k, score: IMPORT_COLLECTION_ALIASES[k].filter(a => importKeyNorm(headerText).includes(importKeyNorm(a))).length }));
        candidates.sort((a,b) => b.score - a.score);
        let collection = candidates[0] && candidates[0].score > 0 ? candidates[0].key : null;
        if (!collection) {
          const h = importKeyNorm(headerText);
          if (/اسمالعميل|رقمالعميل|تليفونالعميل|هاتفالعميل/.test(h)) collection = 'customers';
          else if (/اسمالصنف|كودالصنف|باركود|سعرالبيع/.test(h)) collection = 'items';
          else if (/اسمالمورد|رقمالمورد/.test(h)) collection = 'suppliers';
          else if (/رقمالفاتوره|تاريخالفاتوره|اجماليالفاتوره/.test(h)) collection = 'invoices';
          else if (/اسمالمشروع|كودالمشروع/.test(h)) collection = 'projects';
          else if (/رقمالبلاغ|بلاغالصيانه/.test(h)) collection = 'maintenanceTickets';
        }
        if (!collection) throw new Error('لم أستطع تحديد نوع البيانات من عناوين الأعمدة. استخدم ملف JSON أو صدّر CSV واضحاً باسم جدول البيانات.');
        parsed = { [collection]: rows };
      } else if (!isCsv && !isXml && !isExcel) parsed = JSON.parse(reader.result);
      if (!isCsv && !isXml && !isExcel && window.SyncEngine && SyncEngine.isEncryptedBackup(parsed)) {
        parsed = await SyncEngine.decryptBackupEnvelope(parsed);
      }
      if (!parsed || typeof parsed !== 'object') throw new Error('تنسيق الملف غير مدعوم');
      let source = parsed.database || parsed.db || parsed.data || parsed.backup || parsed;
      if (Array.isArray(source)) throw new Error('ملف JSON عبارة عن قائمة واحدة؛ استخدم CSV لهذا الجدول أو JSON يحتوي جداول النظام.');
      const recognized = {};
      for (const [key, value] of Object.entries(source)) {
        const collection = identifyImportCollection(key);
        if (collection && Array.isArray(value)) recognized[collection] = value;
      }
      if (!Object.keys(recognized).length) throw new Error('لم يتم العثور على جداول معروفة مثل الأصناف أو العملاء أو الفواتير أو الموردين.');
      const counts = Object.entries(recognized).map(([key, rows]) => `${key}: ${rows.length}`).join('، ');
      openConfirmModal(
        'معاينة استيراد البيانات',
        `تم التعرف على ${Object.keys(recognized).length} جدول/جداول (${counts}). سيتم دمج السجلات مع بيانات CamTech الحالية، وتحديث السجل المطابق عند تطابق الرقم أو الكود أو الهاتف أو الاسم. لن يتم حذف الجداول الأخرى أو إعدادات المستخدمين وكلمات PIN. هل تريد المتابعة؟`,
        () => {
          try {
            const next = { ...APP.db };
            const report = [];
            for (const [collection, rows] of Object.entries(recognized)) {
              const merged = mergeImportedRows(next[collection], rows);
              next[collection] = merged.rows;
              report.push(`${collection}: +${merged.added} / تحديث ${merged.updated}`);
            }
            APP.db = next;
            saveDb(true);
            if (typeof refreshCurrentView === 'function') refreshCurrentView();
            showToast('تم دمج البيانات: ' + report.join(' | '), 'success');
          } catch (err) { showToast('فشل الاستيراد: ' + err.message, 'error'); }
        },
        true
      );
    } catch (err) {
      showToast(err.message === 'Unexpected end of JSON input' ? 'ملف JSON غير مكتمل' : (err.message || 'ملف الاستيراد غير صالح'), 'error');
    } finally { resetPicker(); }
  };
  if (/\.xlsx?$/i.test(file.name)) reader.readAsArrayBuffer(file);
  else reader.readAsText(file, 'UTF-8');
};

window.camtechTenantSetStatus = function (message, isError) {
  const el = document.getElementById('camtech-tenant-status');
  if (el) { el.textContent = message; el.style.color = isError ? 'var(--danger, #dc2626)' : ''; }
};
window.camtechTenantConfigure = async function () {
  try {
    if (!window.CamTechTenant) throw new Error('وحدة الاتصال السحابي غير محملة');
    const url = document.getElementById('camtech-sb-url')?.value || '';
    const key = document.getElementById('camtech-sb-key')?.value || '';
    const result = CamTechTenant.configure(url, key);
    await CamTechTenant.getClient();
    camtechTenantSetStatus('تم حفظ إعدادات هذا الجهاز وتحميل مكتبة Supabase. الرابط: ' + result.url, false);
    showToast('تم إعداد اتصال Supabase على هذا الجهاز', 'success');
  } catch (error) {
    camtechTenantSetStatus(error.message || 'تعذر إعداد الاتصال', true);
    showToast(error.message || 'تعذر إعداد الاتصال', 'error');
  }
};
window.camtechTenantSignIn = async function () {
  try {
    const email = document.getElementById('camtech-sb-email')?.value || '';
    const password = document.getElementById('camtech-sb-password')?.value || '';
    if (!email.trim() || !password) throw new Error('أدخل البريد وكلمة المرور داخل البرنامج');
    await CamTechTenant.signIn(email, password);
    document.getElementById('camtech-sb-password').value = '';
    camtechTenantSetStatus('تم تسجيل الدخول بنجاح بالحساب ' + email.trim(), false);
    await camtechTenantLoadCompanies();
    showToast('تم تسجيل الدخول إلى Supabase', 'success');
  } catch (error) {
    camtechTenantSetStatus(error.message || 'فشل تسجيل الدخول', true);
    showToast(error.message || 'فشل تسجيل الدخول', 'error');
  }
};
window.camtechTenantSignOut = async function () {
  try {
    await CamTechTenant.signOut();
    camtechTenantSetStatus('تم تسجيل الخروج من الحساب السحابي.', false);
    const list = document.getElementById('camtech-tenant-companies');
    if (list) list.textContent = 'سجّل الدخول لعرض الشركات.';
  } catch (error) {
    camtechTenantSetStatus(error.message || 'تعذر تسجيل الخروج', true);
  }
};
window.camtechTenantCreateCompany = async function () {
  try {
    const name = document.getElementById('camtech-sb-company')?.value || '';
    if (name.trim().length < 2) throw new Error('اكتب اسم الشركة (حرفان على الأقل)');
    const id = await CamTechTenant.createCompany(name);
    camtechTenantSetStatus('تم إنشاء الشركة والفرع الرئيسي. معرّف الشركة: ' + id, false);
    await camtechTenantLoadCompanies();
    showToast('تم إنشاء الشركة والفرع الرئيسي', 'success');
  } catch (error) {
    camtechTenantSetStatus(error.message || 'تعذر إنشاء الشركة', true);
    showToast(error.message || 'تعذر إنشاء الشركة', 'error');
  }
};
window.camtechTenantSelectCompany = async function (companyId) {
  window.camtechTenantSelectedCompanyId = companyId || '';
  await window.camtechTenantLoadBranches();
};
window.camtechTenantLoadBranches = async function () {
  const companyId = window.camtechTenantSelectedCompanyId;
  const el = document.getElementById('camtech-tenant-branches');
  if (!companyId) { if (el) el.textContent = 'اختر شركة لعرض فروعها.'; return; }
  try {
    const branches = await CamTechTenant.listBranches(companyId);
    const branchSelect = document.getElementById('camtech-sb-branch-select');
    if (branchSelect) {
      const previous = window.camtechTenantSelectedBranchId || branchSelect.value;
      branchSelect.replaceChildren();
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = branches.length ? 'اختر الفرع لمعاينة المزامنة' : 'لا توجد فروع';
      branchSelect.appendChild(placeholder);
      branches.forEach(branch => {
        const option = document.createElement('option');
        option.value = branch.id;
        option.textContent = branch.name + (branch.is_main ? ' — الرئيسي' : '');
        branchSelect.appendChild(option);
      });
      const selected = branches.some(branch => branch.id === previous) ? previous : (branches[0]?.id || '');
      branchSelect.value = selected;
      window.camtechTenantSelectedBranchId = selected;
    }
    if (el) {
      el.replaceChildren();
      if (!branches.length) el.textContent = 'لا توجد فروع ظاهرة لهذا الحساب.';
      branches.forEach(branch => {
        const row = document.createElement('div');
        row.className = 'elevated p-2 mb-1';
        row.textContent = branch.name + (branch.is_main ? ' — الفرع الرئيسي' : '') + (branch.code ? ' (' + branch.code + ')' : '');
        el.appendChild(row);
      });
    }
  } catch (error) {
    if (el) el.textContent = error.message || 'تعذر تحميل الفروع';
    camtechTenantSetStatus(error.message || 'تعذر تحميل الفروع', true);
  }
};
window.camtechTenantPreviewSync = async function () {
  const output = document.getElementById('camtech-tenant-sync-preview');
  try {
    const companyId = window.camtechTenantSelectedCompanyId;
    const branchId = document.getElementById('camtech-sb-branch-select')?.value || window.camtechTenantSelectedBranchId;
    if (!companyId || !branchId) throw new Error('اختر الشركة والفرع أولاً');
    if (!window.APP || !APP.db) throw new Error('قاعدة البيانات المحلية غير جاهزة');
    if (!window.CamTechTenantSync) throw new Error('محرك مزامنة الفروع غير محمل');
    if (output) output.textContent = 'جاري فحص السجلات والتعارضات دون تنفيذ أي كتابة...';
    const report = await CamTechTenantSync.syncBranch(APP.db, companyId, branchId, { dryRun: true });
    if (!report.ok) {
      const examples = (report.conflicts || []).slice(0, 5).map(item => item.key + ': ' + item.reason).join(' | ');
      const message = report.message + ' عدد التعارضات: ' + (report.conflicts || []).length + (examples ? ' — ' + examples : '');
      if (output) output.textContent = message;
      camtechTenantSetStatus(message, true);
      return;
    }
    const p = report.planned;
    let summary = 'معاينة فقط — رفع جديد: ' + p.uploadNew +
      '، تحديثات مرفوعة: ' + p.uploadUpdates +
      '، حذف مرفوع: ' + p.uploadDeletes +
      '، تنزيل جديد: ' + p.downloadNew +
      '، تحديثات منزّلة: ' + p.downloadUpdates +
      '، حذف سحابي سيُطبق: ' + p.applyCloudDeletes + '.';
    if (report.requiresInitialAdoption) summary += ' هذه أول مزامنة وبها ' + report.initialUploadCount + ' سجل محلي؛ يلزم تحديد موافقة الرفع الصريحة قبل التنفيذ.';
    if (output) output.textContent = summary + ' لم يتم تغيير أي بيانات.';
    camtechTenantSetStatus('اكتملت المعاينة دون تغيير البيانات.', false);
  } catch (error) {
    if (output) output.textContent = error.message || 'تعذرت معاينة المزامنة';
    camtechTenantSetStatus(error.message || 'تعذرت معاينة المزامنة', true);
  }
};
window.camtechTenantRunSync = async function () {
  const output = document.getElementById('camtech-tenant-sync-preview');
  try {
    const companyId = window.camtechTenantSelectedCompanyId;
    const branchId = document.getElementById('camtech-sb-branch-select')?.value || window.camtechTenantSelectedBranchId;
    if (!companyId || !branchId) throw new Error('اختر الشركة والفرع أولاً');
    if (!window.APP || !APP.db) throw new Error('قاعدة البيانات المحلية غير جاهزة');
    if (!window.CamTechTenantSync) throw new Error('محرك مزامنة الفروع غير محمل');
    if (output) output.textContent = 'جاري فحص السجلات والتعارضات قبل تنفيذ أي تغيير...';
    const blocker = document.createElement('div');
    blocker.id = 'camtech-tenant-sync-blocker';
    blocker.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(8,15,25,.72);color:#fff;font-weight:700;text-align:center;cursor:wait;';
    blocker.textContent = 'جاري مزامنة بيانات الفرع. لا تغلق البرنامج أو تفصل الإنترنت حتى تظهر النتيجة.';
    document.body.appendChild(blocker);
    try {
    const allowInitialUpload = Boolean(document.getElementById('camtech-tenant-initial-upload-approval')?.checked);
    const result = await CamTechTenantSync.syncBranch(APP.db, companyId, branchId, { allowInitialUpload });
    if (result.requiresInitialAdoption) {
      const message = result.message + ' سجلات محلية جاهزة للرفع: ' + result.initialUploadCount + '، سجلات سحابية جاهزة للتنزيل: ' + result.plannedDownloadCount + '.';
      if (output) output.textContent = message + ' ضع علامة الموافقة الصريحة ثم اضغط تنفيذ المزامنة مرة أخرى.';
      camtechTenantSetStatus(message, false);
      return;
    }
    if (!result.ok) {
      const examples = (result.conflicts || []).slice(0, 5).map(item => item.key + ': ' + item.reason).join(' | ');
      const message = result.message || 'توجد تعارضات تمنع المزامنة.';
      if (output) output.textContent = message + ' عدد التعارضات: ' + result.conflicts.length + (examples ? ' — ' + examples : '');
      camtechTenantSetStatus(message, true);
      showToast(message, 'error');
      return;
    }
    if (await CamTechTenantSync.hashDatabase(APP.db) !== result.sourceHash) {
      throw new Error('تغيرت قاعدة البيانات المحلية أثناء المزامنة؛ لم نعتمد نتائج التنزيل. أعد المزامنة.');
    }
    if (result.databaseChanged) {
      if (!window.SyncEngine || typeof SyncEngine.saveLocalDb !== 'function') {
        throw new Error('محرك الحفظ المحلي غير متاح؛ لم نعتمد النسخة المنزّلة.');
      }
      await SyncEngine.saveLocalDb(result.database, false);
      if (await CamTechTenantSync.hashDatabase(APP.db) !== result.sourceHash) {
        await SyncEngine.saveLocalDb(APP.db, false);
        throw new Error('حدث تعديل محلي أثناء حفظ نتائج المزامنة؛ أعد المزامنة. تم الحفاظ على قاعدة الجهاز الحالية.');
      }
      APP.db = result.database;
      if (typeof refreshCurrentView === 'function') refreshCurrentView();
    }
    CamTechTenantSync.commitBaseline(companyId, branchId, result.baseline);
    const approval = document.getElementById('camtech-tenant-initial-upload-approval');
    if (approval) approval.checked = false;
    const s = result.stats;
    const summary = 'تمت المزامنة الآمنة — رفع جديد: ' + s.uploadedNew +
      '، تحديثات مرفوعة: ' + s.uploadedUpdates +
      '، حذف مرفوع: ' + s.uploadedDeletes +
      '، تنزيل جديد: ' + s.downloadedNew +
      '، تحديثات منزّلة: ' + s.downloadedUpdates +
      '، حذف سحابي مطبق: ' + s.appliedCloudDeletes +
      '، سجلات متطابقة: ' + s.identical + '.';
    if (output) output.textContent = summary;
    camtechTenantSetStatus(summary, false);
    showToast('اكتملت مزامنة بيانات الفرع', 'success');
    } finally {
      blocker.remove();
    }
  } catch (error) {
    if (output) output.textContent = error.message || 'فشلت المزامنة الآمنة';
    camtechTenantSetStatus(error.message || 'فشلت المزامنة الآمنة', true);
    showToast(error.message || 'فشلت المزامنة الآمنة', 'error');
  }
};
window.camtechTenantCreateBranch = async function () {
  try {
    const companyId = window.camtechTenantSelectedCompanyId;
    const name = document.getElementById('camtech-sb-branch-name')?.value || '';
    const code = document.getElementById('camtech-sb-branch-code')?.value || '';
    if (!companyId) throw new Error('اختر الشركة أولاً');
    if (name.trim().length < 2) throw new Error('اكتب اسم الفرع (حرفان على الأقل)');
    await CamTechTenant.createBranch(companyId, name, code);
    document.getElementById('camtech-sb-branch-name').value = '';
    document.getElementById('camtech-sb-branch-code').value = '';
    await camtechTenantLoadBranches();
    camtechTenantSetStatus('تم إنشاء الفرع وربطه بالشركة المحددة.', false);
    showToast('تم إنشاء الفرع بنجاح', 'success');
  } catch (error) {
    camtechTenantSetStatus(error.message || 'تعذر إنشاء الفرع', true);
    showToast(error.message || 'تعذر إنشاء الفرع', 'error');
  }
};
window.camtechTenantLoadCompanies = async function () {
  try {
    const companies = await CamTechTenant.listCompanies();
    const el = document.getElementById('camtech-tenant-companies');
    if (el) {
      el.replaceChildren();
      if (!companies.length) el.textContent = 'لا توجد شركات مرتبطة بهذا الحساب حتى الآن.';
      companies.forEach(company => {
        const row = document.createElement('div');
        row.className = 'elevated p-2 mb-1';
        row.textContent = company.name + ' — ' + company.id;
        el.appendChild(row);
      });
    }
    const select = document.getElementById('camtech-sb-company-select');
    if (select) {
      const previous = select.value;
      select.replaceChildren();
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = companies.length ? 'اختر الشركة' : 'لا توجد شركات';
      select.appendChild(placeholder);
      companies.forEach(company => {
        const option = document.createElement('option');
        option.value = company.id;
        option.textContent = company.name;
        select.appendChild(option);
      });
      const selected = companies.some(company => company.id === previous) ? previous : (companies[0]?.id || '');
      select.value = selected;
      window.camtechTenantSelectCompany(selected);
    }
    camtechTenantSetStatus('تم تحميل ' + companies.length + ' شركة من Supabase.', false);
  } catch (error) {
    camtechTenantSetStatus(error.message || 'تعذر تحميل الشركات', true);
  }
};

window.resetDemoDatabase = function () {
  openConfirmModal(
    'تصفير قاعدة البيانات',
    'تحذير: سيتم استبدال كل البيانات الحالية بالبيانات التجريبية الافتراضية. هل أنت متأكد؟',
    () => {
      APP.db = window.SECUTECH_SEED();
      saveDb(true);
      refreshCurrentView();
      showToast('تمت إعادة التهيئة لبيانات البداية', 'success');
    },
    true
  );
};
