'use strict';

const SYSTEM_TYPES = [
  'كاميرات مراقبة CCTV / IP',
  'إنذار حريق (Fire Alarm)',
  'إنذار سرقة واقتحام',
  'بصمة حضور وأكسس كنترول',
  'انتركم مرئي وصوتي',
  'شبكات داتا وسويتشات وفايبر',
  'سنترال داخلي IP-PBX',
  'ساوند سيستم وإذاعة داخلية',
  'بوابات أمنية وجراج',
  'تيار خفيف متكامل'
];

const PROJECT_STAGES = [
  'معاينة',
  'تم التعاقد',
  'تمديد كابلات',
  'تركيب أجهزة',
  'برمجة وتشغيل',
  'تم التسليم والضمان'
];

const TICKET_STATUSES = [
  'تم الاستلام',
  'جاري الفحص',
  'بانتظار العميل',
  'جاري الإصلاح',
  'جاهز للتسليم',
  'تم التسليم'
];

// ============================================================================
// 4. المقايسات وعروض الأسعار (Quotations / BOQ)
// ============================================================================
APP.views.quotations = function (el) {
  const quotes = APP.db.quotations || [];
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div class="text-sm text-sub">إدارة معاينات المواقع وعروض الأسعار الرسمية وتحويلها لمشاريع تركيب</div>
      <div class="flex gap-2">
        <button class="btn btn-ghost" onclick="navigateTo('calculator')">${icon('calculator', 15)} حاسبة الكاميرات</button>
        <button class="btn btn-primary" onclick="openQuotationModal()">${icon('plus', 15)} إنشاء مقايسة / عرض سعر</button>
      </div>
    </div>

    <div class="card card-pad">
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>الرقم</th><th>التاريخ</th><th>العميل</th><th>النظام</th><th>الموقع</th><th>الإجمالي</th><th>الحالة</th><th>إجراءات</th></tr>
          </thead>
          <tbody>
            ${quotes.map(q => `
              <tr>
                <td class="font-bold">${esc(q.number)}</td>
                <td class="text-xs">${esc(q.date)}<div class="text-muted">صالح حتى ${esc(q.validUntil)}</div></td>
                <td><div class="font-bold">${esc(q.customerName)}</div><div class="text-xs text-muted">${esc(q.customerPhone)}</div></td>
                <td><span class="badge badge-blue">${esc(q.systemType)}</span></td>
                <td class="text-xs">${esc(q.siteAddress || '-')}</td>
                <td class="font-black text-accent">${fmtMoney(q.total)}</td>
                <td><span class="badge ${q.status === 'تم التحويل لمشروع' ? 'badge-green' : q.status === 'مرفوض' ? 'badge-red' : 'badge-amber'}">${esc(q.status)}</span></td>
                <td>
                  <div class="flex flex-wrap gap-1">
                    <button class="btn btn-ghost btn-sm" onclick="printQuotation('${esc(q.id)}')">${icon('printer', 13)} طباعة</button>
                    <button class="btn btn-ghost btn-sm" onclick="openQuotationModal('${esc(q.id)}')">${icon('edit', 13)} تعديل</button>
                    <button class="btn btn-whatsapp btn-sm" onclick="sendQuoteWhatsApp('${esc(q.id)}')" title="إرسال واتساب">${icon('whatsapp', 13)}</button>
                    ${q.status !== 'تم التحويل لمشروع' ? `<button class="btn btn-success btn-sm" onclick="convertQuoteToProject('${esc(q.id)}')">${icon('projects', 13)} تحويل لمشروع</button>` : ''}
                  </div>
                </td>
              </tr>
            `).join('') || '<tr><td colspan="8" class="text-muted text-center p-4">لا توجد مقايسات مسجلة</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
};

window.sendQuoteWhatsApp = function (quoteId) {
  const q = (APP.db.quotations || []).find(x => x.id === quoteId);
  if (!q) return;
  const company = (APP.db.settings && APP.db.settings.companyName) || 'الأمان تكنولوجي';
  const msg = `مرحباً ${q.customerName}،\nعرض سعر رقم ${q.number} من ${company}:\n- النظام: ${q.systemType}\n- الإجمالي: ${fmtMoney(q.total)}\n- صالح حتى: ${q.validUntil}`;
  sendWhatsAppMessage(q.customerPhone, msg);
};

window.openQuotationModal = function (quoteId = null, prefillItems = null, prefillSystem = '') {
  const db = APP.db;
  const existing = quoteId ? (db.quotations || []).find(x => x.id === quoteId) : null;
  APP._draftQuoteItems = existing
    ? JSON.parse(JSON.stringify(existing.items || []))
    : (prefillItems ? JSON.parse(JSON.stringify(prefillItems)) : []);

  const defaultValid = addDaysYmd(7);

  openModal(existing ? `تعديل عرض سعر ${existing.number}` : 'إنشاء مقايسة / عرض سعر جديد', `
    <div class="grid grid-3 gap-2 mb-3">
      <div>
        <label class="field-label">العميل</label>
        <select id="qt-cust">
          ${(db.customers || []).map(c => `<option value="${esc(c.id)}" ${existing && existing.customerId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="field-label">نوع النظام</label>
        <select id="qt-sys">
          ${SYSTEM_TYPES.map(t => `<option ${(existing ? existing.systemType : prefillSystem) === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="field-label">صالح حتى</label>
        <input id="qt-valid" type="date" value="${esc(existing ? existing.validUntil : defaultValid)}">
      </div>
    </div>
    <div class="mb-3">
      <label class="field-label">عنوان الموقع / المعاينة</label>
      <input id="qt-addr" type="text" value="${esc(existing ? existing.siteAddress : '')}" placeholder="مثال: مصنع أو شركة أو فيلا...">
    </div>

    <div class="elevated p-3 mb-3">
      <div class="flex flex-wrap gap-2 mb-2">
        <select id="qt-add-item-sel" style="flex:1;min-width:min(220px,100%);">
          ${(db.items || []).map(i => `<option value="${esc(i.id)}">${esc(i.name)} (${fmtMoney(i.sellPrice)})</option>`).join('')}
        </select>
        <input id="qt-add-qty" type="number" min="1" value="1" style="width:85px;">
        <button class="btn btn-primary btn-sm" onclick="addDraftQuoteItem()">${icon('plus', 14)} إضافة للمقايسة</button>
      </div>
      <div id="qt-items-table"></div>
    </div>

    <div class="grid grid-3 gap-2 mb-2">
      <div><label class="field-label">مصنعية التركيب والبرمجة</label><input id="qt-install" type="number" min="0" value="${existing ? num(existing.installFee) : 1500}" oninput="renderDraftQuoteItems()"></div>
      <div><label class="field-label">خصم</label><input id="qt-disc" type="number" min="0" value="${existing ? num(existing.discount) : 0}" oninput="renderDraftQuoteItems()"></div>
      <div><label class="field-label">الإجمالي النهائي</label><div id="qt-total-preview" class="text-lg font-black text-accent p-2">0</div></div>
    </div>
    <div>
      <label class="field-label">ملاحظات فنية</label>
      <textarea id="qt-notes" rows="2">${esc(existing ? existing.notes : 'شامل التركيب والتشغيل والربط على الموبايل وضمان الأجهزة')}</textarea>
    </div>
  `, `<button class="btn btn-success" onclick="saveQuotation('${esc(quoteId || '')}')">${icon('save', 15)} حفظ عرض السعر</button>`, 'lg');

  renderDraftQuoteItems();
};

window.addDraftQuoteItem = function () {
  const itemId = document.getElementById('qt-add-item-sel').value;
  const qty = Math.max(1, num(document.getElementById('qt-add-qty').value));
  const item = (APP.db.items || []).find(i => i.id === itemId);
  if (!item) return;
  const ex = APP._draftQuoteItems.find(x => x.itemId === item.id);
  if (ex) ex.qty += qty;
  else APP._draftQuoteItems.push({ itemId: item.id, name: item.name, qty, price: num(item.sellPrice), cost: num(item.buyPrice) });
  renderDraftQuoteItems();
};

window.renderDraftQuoteItems = function () {
  const wrap = document.getElementById('qt-items-table');
  if (!wrap) return;
  const items = APP._draftQuoteItems || [];
  wrap.innerHTML = `
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>البند</th><th style="width:75px;">الكمية</th><th style="width:105px;">السعر</th><th>الإجمالي</th><th></th></tr></thead>
        <tbody>
          ${items.map((r, i) => `
            <tr>
              <td class="text-xs font-bold">${esc(r.name)}</td>
              <td><input type="number" min="1" value="${r.qty}" onchange="APP._draftQuoteItems[${i}].qty=Math.max(1,num(this.value)); renderDraftQuoteItems()"></td>
              <td><input type="number" min="0" value="${r.price}" onchange="APP._draftQuoteItems[${i}].price=num(this.value); renderDraftQuoteItems()"></td>
              <td class="font-bold">${fmtMoney(num(r.qty) * num(r.price))}</td>
              <td><button class="btn btn-danger btn-sm" onclick="APP._draftQuoteItems.splice(${i},1); renderDraftQuoteItems()">${icon('close', 13)}</button></td>
            </tr>
          `).join('') || '<tr><td colspan="5" class="text-muted text-center">لم تُضف بنود بعد</td></tr>'}
        </tbody>
      </table>
    </div>
  `;
  const matSum = items.reduce((s, r) => s + num(r.qty) * num(r.price), 0);
  const inst = num(document.getElementById('qt-install')?.value);
  const disc = num(document.getElementById('qt-disc')?.value);
  const tot = Math.max(0, matSum + inst - disc);
  const prev = document.getElementById('qt-total-preview');
  if (prev) prev.textContent = fmtMoney(tot);
};

window.saveQuotation = function (quoteId) {
  const db = APP.db;
  const custId = document.getElementById('qt-cust').value;
  const cust = (db.customers || []).find(c => c.id === custId) || (db.customers || [])[0] || { id: 'CUST-00', name: 'عميل نقدي', phone: '', address: '' };
  const items = APP._draftQuoteItems || [];
  if (!items.length) return showToast('أضف بنداً واحداً على الأقل للمقايسة', 'error');
  const installFee = num(document.getElementById('qt-install').value);
  const discount = num(document.getElementById('qt-disc').value);
  const matSum = items.reduce((s, r) => s + num(r.qty) * num(r.price), 0);
  const total = Math.max(0, matSum + installFee - discount);

  if (quoteId) {
    const q = db.quotations.find(x => x.id === quoteId);
    if (q) {
      q.customerId = cust.id;
      q.customerName = cust.name;
      q.customerPhone = cust.phone;
      q.systemType = document.getElementById('qt-sys').value;
      q.validUntil = document.getElementById('qt-valid').value;
      q.siteAddress = document.getElementById('qt-addr').value.trim();
      q.items = items;
      q.installFee = installFee;
      q.discount = discount;
      q.total = total;
      q.notes = document.getElementById('qt-notes').value.trim();
    }
  } else {
    db.quotations.unshift({
      id: uid('QT'),
      number: nextDocNumber(db.quotations, 'number', 'QT-2026-', 1, 2, true),
      date: todayYmd(),
      validUntil: document.getElementById('qt-valid').value,
      customerId: cust.id,
      customerName: cust.name,
      customerPhone: cust.phone,
      systemType: document.getElementById('qt-sys').value,
      siteAddress: document.getElementById('qt-addr').value.trim() || cust.address,
      status: 'بانتظار الموافقة',
      items,
      installFee,
      discount,
      total,
      notes: document.getElementById('qt-notes').value.trim()
    });
  }
  saveDb();
  closeModal();
  navigateTo('quotations');
  showToast('تم حفظ عرض السعر بنجاح', 'success');
};

window.convertQuoteToProject = function (quoteId) {
  const db = APP.db;
  const q = (db.quotations || []).find(x => x.id === quoteId);
  if (!q) return;

  const shortages = [];
  for (const m of q.items || []) {
    const it = (db.items || []).find(i => i.id === m.itemId);
    if (it && num(it.stock) < num(m.qty)) {
      shortages.push(`${it.name} (متاح ${it.stock} / مطلوب ${m.qty})`);
    }
  }

  openModal(`تحويل العرض ${q.number} إلى مشروع`, `
    <div class="mb-3 text-sm">
      <div><strong>العميل:</strong> ${esc(q.customerName)}</div>
      <div><strong>إجمالي التعاقد:</strong> <span class="text-accent font-black">${fmtMoney(q.total)}</span></div>
    </div>
    ${shortages.length ? `
      <div class="elevated p-2 mb-3 text-xs text-amber" style="border-right:3px solid #F59E0B;">
        <strong>تنبيه نواقص مخزون:</strong><br>${shortages.map(s => `• ${esc(s)}`).join('<br>')}
      </div>
    ` : ''}
    <div class="grid grid-2 gap-3">
      <div>
        <label class="field-label">المهندس / الفني المسؤول</label>
        <select id="cqp-tech">${(db.technicians || []).map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select>
      </div>
      <div>
        <label class="field-label">تاريخ التسليم المتوقع</label>
        <input id="cqp-due" type="date" value="${addDaysYmd(7)}">
      </div>
      <div>
        <label class="field-label">مقدم التعاقد المدفوع الآن</label>
        <input id="cqp-paid" type="number" min="0" value="0">
      </div>
      <div>
        <label class="field-label">الخزينة المستلمة</label>
        <select id="cqp-acc">${(db.accounts || []).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select>
      </div>
    </div>
  `, `<button class="btn btn-success" onclick="confirmConvertQuoteToProject('${esc(quoteId)}')">${icon('check', 15)} تأكيد التحويل وخصم الخامات</button>`);
};

window.confirmConvertQuoteToProject = function (quoteId) {
  const db = APP.db;
  const q = (db.quotations || []).find(x => x.id === quoteId);
  if (!q) return;
  const techId = document.getElementById('cqp-tech').value;
  const tech = (db.technicians || []).find(t => t.id === techId) || { id: '', name: 'غير محدد' };
  const dueDate = document.getElementById('cqp-due').value || todayYmd();
  const paidAmount = Math.min(num(q.total), Math.max(0, num(document.getElementById('cqp-paid').value)));
  const accId = document.getElementById('cqp-acc').value;
  const code = nextDocNumber(db.projects, 'code', 'PRJ-2026-', 1, 2, true);

  const prj = {
    id: uid('PRJ'),
    code,
    title: `${q.systemType} — ${q.customerName}`,
    systemType: q.systemType,
    customerId: q.customerId,
    customerName: q.customerName,
    customerPhone: q.customerPhone,
    siteAddress: q.siteAddress,
    technicianId: tech.id,
    technicianName: tech.name,
    stage: 'تم التعاقد',
    startDate: todayYmd(),
    dueDate,
    warrantyMonths: db.settings.defaultWarrantyMonths || 12,
    materials: JSON.parse(JSON.stringify(q.items)),
    installFee: q.installFee,
    siteExpenses: 0,
    discount: q.discount,
    contractTotal: q.total,
    paidAmount,
    payments: paidAmount > 0 ? [{ date: todayYmd(), amount: paidAmount, method: 'دفعة تعاقد', note: 'عند تحويل المقايسة' }] : [],
    notes: q.notes
  };

  for (const m of prj.materials) {
    const it = db.items.find(i => i.id === m.itemId);
    if (it) it.stock = num(it.stock) - num(m.qty);
  }
  if (paidAmount > 0) {
    recordTreasuryTx('in', accId, paidAmount, 'دفعات مشاريع', code, `مقدم تعاقد ${q.customerName}`);
  }
  q.status = 'تم التحويل لمشروع';
  db.projects.unshift(prj);
  saveDb(true);
  closeModal();
  navigateTo('projects');
  showToast(`تم تحويل العرض إلى المشروع ${prj.code} بنجاح!`, 'success');
};

window.printQuotation = function (quoteId) {
  const q = (APP.db.quotations || []).find(x => x.id === quoteId);
  if (!q) return;
  const s = APP.db.settings;
  printHtmlDocument(`
    <div style="display:flex;justify-content:space-between;border-bottom:2px solid #0284C7;padding-bottom:10px;">
      <div>
        <div style="font-size:20px;font-weight:900;color:#0369A1;">${esc(s.companyName)}</div>
        <div style="font-size:11.5px;color:#475569;">${esc(s.tagline)}</div>
        <div style="font-size:11.5px;">هاتف: ${esc(s.phone)} | ${esc(s.address)}</div>
      </div>
      <div style="text-align:left;">
        <div style="font-size:18px;font-weight:900;">عرض سعر ومقايسة فنية</div>
        <div>رقم: <strong>${esc(q.number)}</strong></div>
        <div>التاريخ: ${esc(q.date)} | صالح حتى: ${esc(q.validUntil)}</div>
      </div>
    </div>
    <div style="margin-top:10px;background:#F8FAFC;padding:8px 12px;border:1px solid #CBD5E1;border-radius:6px;">
      <div><strong>السادة:</strong> ${esc(q.customerName)} (${esc(q.customerPhone || '-')})</div>
      <div><strong>النظام المطلوب:</strong> ${esc(q.systemType)} | <strong>الموقع:</strong> ${esc(q.siteAddress || '-')}</div>
    </div>
    <table class="print-table">
      <thead><tr><th>#</th><th>وصف البند والمواصفات</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead>
      <tbody>
        ${q.items.map((it, i) => `
          <tr>
            <td>${i + 1}</td>
            <td>${esc(it.name)}</td>
            <td>${it.qty}</td>
            <td>${fmtMoney(it.price)}</td>
            <td><strong>${fmtMoney(num(it.qty) * num(it.price))}</strong></td>
          </tr>
        `).join('')}
        <tr>
          <td>${q.items.length + 1}</td>
          <td>أعمال التركيب والتمديد والبرمجة والتشغيل</td>
          <td>1</td>
          <td>${fmtMoney(q.installFee)}</td>
          <td><strong>${fmtMoney(q.installFee)}</strong></td>
        </tr>
      </tbody>
    </table>
    <div style="display:flex;justify-content:space-between;margin-top:14px;">
      <div style="width:60%;font-size:11px;white-space:pre-line;border:1px solid #CBD5E1;padding:8px;border-radius:6px;">
        <strong>الشروط والملاحظات:</strong>\n${esc(s.quoteTerms)}\n${q.notes ? '\nملاحظة: ' + esc(q.notes) : ''}
      </div>
      <div style="width:36%;border:1px solid #CBD5E1;padding:10px;border-radius:6px;">
        <div style="display:flex;justify-content:space-between;"><span>الخصم:</span><span>${fmtMoney(q.discount)}</span></div>
        <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:900;margin-top:6px;"><span>الإجمالي النهائي:</span><span>${fmtMoney(q.total)}</span></div>
      </div>
    </div>
  `);
};

// ============================================================================
// 5. مشاريع التركيبات والتيار الخفيف (Projects & Job Orders)
// ============================================================================
APP.views.projects = function (el) {
  const stageFilter = APP._prjStage || 'الكل';

  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div id="prj-stage-tabs" class="tabs-bar">
        ${['الكل', ...PROJECT_STAGES].map(st => `
          <button class="tab-btn ${stageFilter === st ? 'active' : ''}" onclick="setProjectStageFilter(${jsArg(st)}, this)">${esc(st)}</button>
        `).join('')}
      </div>
      <div class="flex flex-wrap gap-2">
        <input type="text" style="min-width:min(190px,100%);flex:1;" value="${esc(APP._prjSearch || '')}" placeholder="بحث في المشاريع..." oninput="APP._prjSearch=this.value; renderProjectsGridOnly()">
        <button class="btn btn-primary" onclick="openNewProjectModal()">${icon('plus', 15)} مشروع تركيب جديد</button>
      </div>
    </div>
    <div id="projects-grid-container" class="grid grid-2"></div>
  `;
  renderProjectsGridOnly();
};

window.setProjectStageFilter = function (stage, btnEl) {
  APP._prjStage = stage;
  document.querySelectorAll('#prj-stage-tabs .tab-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  renderProjectsGridOnly();
};

window.renderProjectsGridOnly = function () {
  const wrap = document.getElementById('projects-grid-container');
  if (!wrap) return;
  const stageFilter = APP._prjStage || 'الكل';
  const q = (APP._prjSearch || '').trim().toLowerCase();
  const projects = (APP.db.projects || []).filter(p => {
    const stageOk = stageFilter === 'الكل' || p.stage === stageFilter;
    const textOk = !q || (p.title + ' ' + p.code + ' ' + p.customerName + ' ' + (p.technicianName || '')).toLowerCase().includes(q);
    return stageOk && textOk;
  });

  wrap.innerHTML = projects.map(p => {
    const rem = Math.max(0, num(p.contractTotal) - num(p.paidAmount));
    const matCost = (p.materials || []).reduce((s, m) => s + num(m.qty) * num(m.cost), 0);
    const profit = num(p.contractTotal) - matCost - num(p.siteExpenses);
    const stageIdx = PROJECT_STAGES.indexOf(p.stage);
    const progress = Math.round(((stageIdx + 1) / PROJECT_STAGES.length) * 100);
    return `
      <div class="card card-pad flex flex-col gap-3">
        <div class="flex items-start justify-between gap-2">
          <div>
            <div class="flex items-center gap-2">
              <span class="badge badge-blue">${esc(p.code)}</span>
              <span class="badge badge-purple">${esc(p.systemType)}</span>
            </div>
            <h3 class="font-black text-base mt-1">${esc(p.title)}</h3>
            <div class="text-xs text-sub">العميل: ${esc(p.customerName)} (${esc(p.customerPhone)}) • ${esc(p.siteAddress)}</div>
          </div>
          <select style="width:auto;font-size:12px;padding:5px 8px;" onchange="changeProjectStage('${esc(p.id)}', this.value)">
            ${PROJECT_STAGES.map(st => `<option ${p.stage === st ? 'selected' : ''}>${esc(st)}</option>`).join('')}
          </select>
        </div>

        <div>
          <div class="flex justify-between text-xs mb-1">
            <span>المسؤول: <strong>${esc(p.technicianName || '-')}</strong></span>
            <span>التقدم: ${progress}%</span>
          </div>
          <div style="height:8px;background:var(--bg-elevated);border-radius:999px;overflow:hidden;">
            <div style="width:${progress}%;height:100%;background:linear-gradient(90deg,#0284C7,#10B981);"></div>
          </div>
        </div>

        <div class="grid grid-4 project-mini-stats gap-2 elevated p-2 text-xs">
          <div><span class="text-muted">قيمة العقد</span><div class="font-black">${fmtMoney(p.contractTotal)}</div></div>
          <div><span class="text-muted">المدفوع</span><div class="font-black text-green">${fmtMoney(p.paidAmount)}</div></div>
          <div><span class="text-muted">المتبقي</span><div class="font-black ${rem > 0 ? 'text-amber' : 'text-green'}">${fmtMoney(rem)}</div></div>
          <div><span class="text-muted">${isAdmin() ? 'صافي الربح' : 'التسليم'}</span><div class="font-black text-accent">${isAdmin() ? fmtMoney(profit) : esc(p.dueDate || '-')}</div></div>
        </div>

        <div class="text-xs text-sub">${(p.materials || []).length} بنود خامات وأجهزة • مصاريف موقع: ${fmtMoney(p.siteExpenses)}</div>

        <div class="flex flex-wrap gap-2">
          <button class="btn btn-success btn-sm" onclick="addProjectPaymentModal('${esc(p.id)}')">${icon('dollar', 13)} تحصيل دفعة</button>
          <button class="btn btn-ghost btn-sm" onclick="openAddProjectMaterialsModal('${esc(p.id)}')">${icon('inventory', 13)} صرف خامات</button>
          <button class="btn btn-ghost btn-sm" onclick="addProjectExpenseModal('${esc(p.id)}')">${icon('finance', 13)} مصروف موقع</button>
          <button class="btn btn-ghost btn-sm" onclick="openProjectDetailsModal('${esc(p.id)}')">${icon('invoices', 13)} تفاصيل</button>
          <button class="btn btn-whatsapp btn-sm" onclick="sendProjectWhatsApp('${esc(p.id)}')" title="تحديث عبر واتساب">${icon('whatsapp', 13)}</button>
          <button class="btn btn-primary btn-sm" onclick="printProjectHandover('${esc(p.id)}')">${icon('printer', 13)} محضر تسليم</button>
        </div>
      </div>
    `;
  }).join('') || '<div class="card card-pad text-muted">لا توجد مشاريع مطابقة</div>';
};

window.sendProjectWhatsApp = function (id) {
  const p = (APP.db.projects || []).find(x => x.id === id);
  if (!p) return;
  const rem = Math.max(0, num(p.contractTotal) - num(p.paidAmount));
  const msg = `مرحباً ${p.customerName}،\nتحديث بخصوص مشروع (${p.title}) كود ${p.code}:\n- المرحلة الحالية: ${p.stage}\n- المهندس المسؤول: ${p.technicianName || '-'}\n- المتبقي من التعاقد: ${fmtMoney(rem)}`;
  sendWhatsAppMessage(p.customerPhone, msg);
};

window.openAddProjectMaterialsModal = function (id) {
  const db = APP.db;
  const p = (db.projects || []).find(x => x.id === id);
  if (!p) return;
  openModal(`صرف خامات وأجهزة للمشروع — ${p.code}`, `
    <div class="elevated p-3 mb-3">
      <div class="flex flex-wrap gap-2">
        <select id="pm-item" style="flex:1;min-width:min(210px,100%);">
          ${(db.items || []).map(i => `<option value="${esc(i.id)}">${esc(i.name)} (متاح: ${i.stock})</option>`).join('')}
        </select>
        <input id="pm-qty" type="number" min="1" value="1" style="width:80px;">
        <button class="btn btn-primary btn-sm" onclick="addMaterialToProject('${esc(p.id)}')">${icon('plus', 14)} صرف للمشروع</button>
      </div>
    </div>
    <div class="text-xs font-bold mb-1">الخامات المصروفة حالياً (${(p.materials || []).length}):</div>
    <div class="table-wrap" style="max-height:220px;overflow-y:auto;">
      <table class="data-table">
        <thead><tr><th>الصنف</th><th>الكمية</th>${isAdmin() ? '<th>التكلفة</th>' : ''}</tr></thead>
        <tbody>
          ${(p.materials || []).map(m => `<tr><td class="text-xs">${esc(m.name)}</td><td>${m.qty}</td>${isAdmin() ? `<td>${fmtMoney(num(m.qty) * num(m.cost))}</td>` : ''}</tr>`).join('') || `<tr><td colspan="${isAdmin() ? 3 : 2}" class="text-muted">لا توجد خامات مصروفة</td></tr>`}
        </tbody>
      </table>
    </div>
  `);
};

window.addMaterialToProject = function (id) {
  const db = APP.db;
  const p = db.projects.find(x => x.id === id);
  const item = db.items.find(i => i.id === document.getElementById('pm-item').value);
  const qty = Math.max(1, num(document.getElementById('pm-qty').value));
  if (!p || !item) return;
  if (num(item.stock) < qty) showToast(`تنبيه: الرصيد المتاح من (${item.name}) هو ${item.stock}`, 'warn');
  item.stock = num(item.stock) - qty;
  const existing = (p.materials || []).find(m => m.itemId === item.id);
  if (existing) existing.qty = num(existing.qty) + qty;
  else p.materials.push({ itemId: item.id, name: item.name, qty, price: num(item.sellPrice), cost: num(item.buyPrice) });
  saveDb();
  closeModal();
  openAddProjectMaterialsModal(id);
  renderProjectsGridOnly();
  showToast('تم صرف الصنف للمشروع وخصمه من المخزن', 'success');
};

window.changeProjectStage = function (id, stage) {
  const p = (APP.db.projects || []).find(x => x.id === id);
  if (!p) return;
  p.stage = stage;
  saveDb();
  renderProjectsGridOnly();
  showToast(`تم تحديث مرحلة المشروع إلى (${stage})`, 'success');
};

window.addProjectPaymentModal = function (id) {
  const p = (APP.db.projects || []).find(x => x.id === id);
  if (!p) return;
  const rem = Math.max(0, num(p.contractTotal) - num(p.paidAmount));
  openModal(`تحصيل دفعة — ${p.code}`, `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">المبلغ (المتبقي ${fmtMoney(rem)})</label><input id="pp-amt" type="number" min="1" value="${rem}"></div>
      <div><label class="field-label">الخزينة</label><select id="pp-acc">${(APP.db.accounts || []).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></div>
      <div><label class="field-label">طريقة الدفع</label><select id="pp-method"><option>نقدي</option><option>تحويل بنكي</option><option>إنستاباي</option></select></div>
      <div><label class="field-label">بيان الدفعة</label><input id="pp-note" type="text" value="دفعة على حساب المشروع"></div>
    </div>
  `, `<button class="btn btn-success" onclick="saveProjectPayment('${esc(id)}')">تأكيد التحصيل</button>`);
};

window.saveProjectPayment = function (id) {
  const p = (APP.db.projects || []).find(x => x.id === id);
  if (!p) return;
  const rem = Math.max(0, num(p.contractTotal) - num(p.paidAmount));
  if (rem <= 0) return showToast('تم سداد كامل قيمة المشروع بالفعل', 'info');
  const amt = Math.min(rem, Math.max(0, num(document.getElementById('pp-amt').value)));
  if (amt <= 0) return showToast('أدخل مبلغ صحيح', 'error');
  const accId = document.getElementById('pp-acc').value;
  const method = document.getElementById('pp-method').value;
  const note = document.getElementById('pp-note').value.trim();
  p.paidAmount = num(p.paidAmount) + amt;
  p.payments.push({ date: todayYmd(), amount: amt, method, note });
  recordTreasuryTx('in', accId, amt, 'دفعات مشاريع', p.code, `${p.customerName} — ${note}`);
  saveDb();
  closeModal();
  renderProjectsGridOnly();
  showToast('تم تسجيل الدفعة في المشروع والخزينة', 'success');
};

window.addProjectExpenseModal = function (id) {
  const p = (APP.db.projects || []).find(x => x.id === id);
  if (!p) return;
  openModal(`تسجيل مصروف موقع — ${p.code}`, `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">المبلغ</label><input id="pe-amt" type="number" min="1" value="200"></div>
      <div><label class="field-label">الصرف من</label><select id="pe-acc">${(APP.db.accounts || []).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></div>
    </div>
    <div class="mt-2"><label class="field-label">الوصف</label><input id="pe-note" type="text" placeholder="مثال: مواسير / إكسسوارات إضافية / انتقالات"></div>
  `, `<button class="btn btn-primary" onclick="saveProjectExpense('${esc(id)}')">تسجيل المصروف</button>`);
};

window.saveProjectExpense = function (id) {
  const p = (APP.db.projects || []).find(x => x.id === id);
  if (!p) return;
  const amt = num(document.getElementById('pe-amt').value);
  if (amt <= 0) return;
  const accId = document.getElementById('pe-acc').value;
  const note = document.getElementById('pe-note').value.trim() || 'مصروف موقع';
  p.siteExpenses = num(p.siteExpenses) + amt;
  APP.db.expenses.unshift({ id: uid('EXP'), date: todayYmd(), category: 'مصاريف مشاريع ومواقع', title: `${p.code}: ${note}`, amount: amt, accountId: accId, notes: '' });
  recordTreasuryTx('out', accId, amt, 'مصاريف مواقع', p.code, note);
  saveDb();
  closeModal();
  renderProjectsGridOnly();
  showToast('تم خصم مصروف الموقع', 'success');
};

window.openProjectDetailsModal = function (id) {
  const p = (APP.db.projects || []).find(x => x.id === id);
  if (!p) return;
  openModal(`تفاصيل المشروع ${p.code}`, `
    <div class="mb-3">
      <div class="font-bold">${esc(p.title)}</div>
      <div class="text-xs text-sub">الفني المسؤول: ${esc(p.technicianName)} | الضمان: ${p.warrantyMonths} شهر</div>
    </div>
    <div class="font-bold text-sm mb-1">الأجهزة والخامات المصروفة للموقع:</div>
    <div class="table-wrap mb-3">
      <table class="data-table">
        <thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead>
        <tbody>
          ${(p.materials || []).map(m => `<tr><td>${esc(m.name)}</td><td>${m.qty}</td><td>${fmtMoney(m.price)}</td><td>${fmtMoney(num(m.qty) * num(m.price))}</td></tr>`).join('') || '<tr><td colspan="4" class="text-muted">لا توجد خامات مسجلة</td></tr>'}
        </tbody>
      </table>
    </div>
    <div class="font-bold text-sm mb-1">سجل الدفعات:</div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>التاريخ</th><th>المبلغ</th><th>الطريقة</th><th>ملاحظات</th></tr></thead>
        <tbody>
          ${(p.payments || []).map(pay => `<tr><td>${esc(pay.date)}</td><td class="text-green font-bold">${fmtMoney(pay.amount)}</td><td>${esc(pay.method)}</td><td>${esc(pay.note)}</td></tr>`).join('') || '<tr><td colspan="4" class="text-muted">لا توجد دفعات بعد</td></tr>'}
        </tbody>
      </table>
    </div>
  `);
};

window.openNewProjectModal = function () {
  const db = APP.db;
  openModal('فتح مشروع تركيب وتيار خفيف جديد', `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">عنوان المشروع</label><input id="np-title" type="text" placeholder="مثال: تركيب 8 كاميرات وشبكة لشركة..."></div>
      <div><label class="field-label">النظام</label><select id="np-sys">${SYSTEM_TYPES.map(t => `<option>${esc(t)}</option>`).join('')}</select></div>
      <div><label class="field-label">العميل</label><select id="np-cust">${(db.customers || []).map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></div>
      <div><label class="field-label">المهندس / الفني المسؤول</label><select id="np-tech">${(db.technicians || []).map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></div>
      <div><label class="field-label">قيمة التعاقد الإجمالية</label><input id="np-total" type="number" min="0" value="15000"></div>
      <div><label class="field-label">أجرة التركيب</label><input id="np-install" type="number" min="0" value="2500"></div>
    </div>
    <div class="mt-2"><label class="field-label">عنوان الموقع وملاحظات</label><input id="np-addr" type="text"></div>
  `, `<button class="btn btn-primary" onclick="saveNewProject()">إنشاء المشروع</button>`);
};

window.saveNewProject = function () {
  const db = APP.db;
  const title = document.getElementById('np-title').value.trim();
  if (!title) return showToast('أدخل عنوان المشروع', 'error');
  const cust = (db.customers || []).find(c => c.id === document.getElementById('np-cust').value) || (db.customers || [])[0] || { id: 'CUST-00', name: 'عميل نقدي', phone: '', address: '' };
  const tech = db.technicians.find(t => t.id === document.getElementById('np-tech').value) || { id: '', name: '-' };
  db.projects.unshift({
    id: uid('PRJ'),
    code: nextDocNumber(db.projects, 'code', 'PRJ-2026-', 1, 2, true),
    title,
    systemType: document.getElementById('np-sys').value,
    customerId: cust.id,
    customerName: cust.name,
    customerPhone: cust.phone,
    siteAddress: document.getElementById('np-addr').value.trim() || cust.address,
    technicianId: tech.id,
    technicianName: tech.name,
    stage: 'معاينة',
    startDate: todayYmd(),
    dueDate: addDaysYmd(7),
    warrantyMonths: 12,
    materials: [],
    installFee: num(document.getElementById('np-install').value),
    siteExpenses: 0,
    discount: 0,
    contractTotal: num(document.getElementById('np-total').value),
    paidAmount: 0,
    payments: [],
    notes: ''
  });
  saveDb();
  closeModal();
  renderProjectsGridOnly();
  showToast('تم إنشاء المشروع الجديد', 'success');
};

window.printProjectHandover = function (id) {
  const p = (APP.db.projects || []).find(x => x.id === id);
  if (!p) return;
  const s = APP.db.settings;
  printHtmlDocument(`
    <div style="display:flex;justify-content:space-between;border-bottom:2px solid #059669;padding-bottom:10px;">
      <div>
        <div style="font-size:20px;font-weight:900;color:#059669;">${esc(s.companyName)}</div>
        <div style="font-size:11.5px;">${esc(s.tagline)}</div>
        <div style="font-size:11.5px;">هاتف: ${esc(s.phone)}</div>
      </div>
      <div style="text-align:left;">
        <div style="font-size:17px;font-weight:900;">محضر استلام وتشغيل وشهادة ضمان</div>
        <div>كود المشروع: <strong>${esc(p.code)}</strong></div>
        <div>التاريخ: ${todayYmd()}</div>
      </div>
    </div>
    <div style="margin-top:12px;padding:10px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;">
      <div><strong>العميل:</strong> ${esc(p.customerName)} (${esc(p.customerPhone)})</div>
      <div><strong>المشروع:</strong> ${esc(p.title)} (${esc(p.systemType)})</div>
      <div><strong>الموقع:</strong> ${esc(p.siteAddress)} | <strong>المهندس المشرف:</strong> ${esc(p.technicianName)}</div>
      <div><strong>مدة الضمان:</strong> ${p.warrantyMonths} شهراً تبدأ من تاريخ الاستلام.</div>
    </div>
    <table class="print-table">
      <thead><tr><th>#</th><th>البند / الجهاز المركب</th><th>الكمية</th></tr></thead>
      <tbody>
        ${(p.materials || []).map((m, i) => `<tr><td>${i + 1}</td><td>${esc(m.name)}</td><td>${m.qty}</td></tr>`).join('')}
      </tbody>
    </table>
    <div style="margin-top:16px;font-size:12px;">
      تم فحص وتشغيل جميع الأجهزة والكابلات والربط البرمجي والتأكد من كفاءة النظام بحضور ممثل العميل.
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:34px;font-weight:700;">
      <div>توقيع المهندس / الفني: ...........................</div>
      <div>توقيع العميل بالاستلام: ...........................</div>
    </div>
  `);
};

// ============================================================================
// 6. حاسبة أنظمة المراقبة والتيار الخفيف (CCTV & Storage Calculator)
// ============================================================================
APP.views.calculator = function (el) {
  const c = APP._calc || { cameras: 8, mp: 2, codec: 'H.265+', fps: 20, days: 30, hoursPerDay: 24, avgDist: 35, sysMode: 'analog' };
  APP._calc = c;
  const items = APP.db.items || [];
  const camItems = items.filter(i => i.category.includes('كاميرات'));
  const recItems = items.filter(i => i.category.includes('تسجيل') || i.code.includes('DVR') || i.code.includes('NVR'));
  const hddItems = items.filter(i => i.category.includes('تخزين') || i.code.includes('HDD'));
  const cableItems = items.filter(i => i.category.includes('كابلات'));

  el.innerHTML = `
    <div class="grid grid-2">
      <div class="card card-pad">
        <h3 class="font-black text-base mb-3 flex items-center gap-2">${icon('calculator', 18)} مدخلات معاينة نظام المراقبة</h3>
        <div class="grid grid-2 gap-3">
          <div>
            <label class="field-label">نوع النظام</label>
            <select onchange="APP._calc.sysMode=this.value; updateCalcResultsOnly()">
              <option value="analog" ${c.sysMode === 'analog' ? 'selected' : ''}>Analog HD (DVR + RG59)</option>
              <option value="ip" ${c.sysMode === 'ip' ? 'selected' : ''}>IP Network (NVR + PoE + Cat6)</option>
            </select>
          </div>
          <div>
            <label class="field-label">عدد الكاميرات</label>
            <input type="number" min="1" max="128" value="${c.cameras}" oninput="APP._calc.cameras=Math.max(1,num(this.value)); updateCalcResultsOnly()">
          </div>
          <div>
            <label class="field-label">دقة الكاميرات (Megapixel)</label>
            <select onchange="APP._calc.mp=num(this.value); updateCalcResultsOnly()">
              ${[2, 4, 5, 8].map(m => `<option value="${m}" ${c.mp === m ? 'selected' : ''}>${m} Megapixel</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="field-label">ضغط الفيديو (Compression)</label>
            <select onchange="APP._calc.codec=this.value; updateCalcResultsOnly()">
              ${['H.265+', 'H.265', 'H.264'].map(x => `<option ${c.codec === x ? 'selected' : ''}>${x}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="field-label">الإطارات في الثانية (FPS)</label>
            <select onchange="APP._calc.fps=num(this.value); updateCalcResultsOnly()">
              ${[12, 15, 20, 25, 30].map(f => `<option value="${f}" ${c.fps === f ? 'selected' : ''}>${f} FPS</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="field-label">أيام التسجيل المطلوبة</label>
            <input type="number" min="1" max="365" value="${c.days}" oninput="APP._calc.days=Math.max(1,num(this.value)); updateCalcResultsOnly()">
          </div>
          <div>
            <label class="field-label">ساعات التسجيل يومياً</label>
            <input type="number" min="1" max="24" value="${c.hoursPerDay}" oninput="APP._calc.hoursPerDay=Math.min(24,Math.max(1,num(this.value))); updateCalcResultsOnly()">
          </div>
          <div>
            <label class="field-label">متوسط مسافة الكاميرا (متر)</label>
            <input type="number" min="5" max="300" value="${c.avgDist}" oninput="APP._calc.avgDist=Math.max(5,num(this.value)); updateCalcResultsOnly()">
          </div>
        </div>

        <div class="mt-4 pt-3" style="border-top:1px solid var(--border-soft);">
          <div class="text-xs font-bold text-sub mb-2">اختيار الموديلات من المخزن عند التحويل لعرض سعر:</div>
          <div class="grid grid-2 gap-2">
            <div>
              <label class="field-label">موديل الكاميرا</label>
              <select id="calc-pick-cam">${(camItems.length ? camItems : items).map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('')}</select>
            </div>
            <div>
              <label class="field-label">جهاز التسجيل (DVR/NVR)</label>
              <select id="calc-pick-rec">${(recItems.length ? recItems : items).map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('')}</select>
            </div>
            <div>
              <label class="field-label">الهارد ديسك</label>
              <select id="calc-pick-hdd">${(hddItems.length ? hddItems : items).map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('')}</select>
            </div>
            <div>
              <label class="field-label">نوع الكابل</label>
              <select id="calc-pick-cbl">${(cableItems.length ? cableItems : items).map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('')}</select>
            </div>
          </div>
        </div>
      </div>

      <div id="calc-results-panel" class="card card-pad flex flex-col justify-between gap-3"></div>
    </div>
  `;
  updateCalcResultsOnly();
};

window.updateCalcResultsOnly = function () {
  const panel = document.getElementById('calc-results-panel');
  if (!panel) return;
  const c = APP._calc;
  const baseMbpsByMp = { 2: 2.0, 4: 3.5, 5: 4.5, 8: 7.5 };
  const codecFactor = { 'H.264': 1.0, 'H.265': 0.55, 'H.265+': 0.35 };
  const fpsFactor = c.fps / 25;
  const mbpsPerCam = (baseMbpsByMp[c.mp] || 2.5) * (codecFactor[c.codec] || 0.5) * fpsFactor;
  const totalMbps = mbpsPerCam * c.cameras;
  const gbPerDay = (totalMbps * 3600 * c.hoursPerDay) / 8 / 1024;
  const totalGb = gbPerDay * c.days;
  const totalTb = totalGb / 1000;
  const recHdd = totalTb <= 1 ? '1TB' : totalTb <= 2 ? '2TB' : totalTb <= 4 ? '4TB' : totalTb <= 6 ? '6TB' : totalTb <= 8 ? '8TB' : `${Math.ceil(totalTb)}TB`;
  const ampsNeeded = Math.ceil(c.cameras * 1.2);
  const poeWatts = Math.ceil(c.cameras * 8.5);
  const cableMeters = Math.ceil(c.cameras * c.avgDist * 1.15);
  const rollsNeeded = Math.ceil(cableMeters / (c.sysMode === 'ip' ? 305 : 100));

  panel.innerHTML = `
    <div>
      <h3 class="font-black text-base mb-3 flex items-center gap-2">${icon('chart', 18)} النتائج الهندسية والتوصيات</h3>
      <div class="grid grid-2 gap-3">
        <div class="elevated p-3">
          <div class="text-xs text-sub">المساحة التخزينية المطلوبة</div>
          <div class="text-2xl font-black text-accent mt-1">${totalTb.toFixed(2)} TB</div>
          <div class="text-xs text-muted">${Math.round(gbPerDay)} GB/يوم • (${totalMbps.toFixed(1)} Mbps)</div>
        </div>
        <div class="elevated p-3">
          <div class="text-xs text-sub">الهارد ديسك الموصى به</div>
          <div class="text-2xl font-black text-green mt-1">${recHdd}</div>
          <div class="text-xs text-muted">WD Purple / Seagate SkyHawk</div>
        </div>
        <div class="elevated p-3">
          <div class="text-xs text-sub">${c.sysMode === 'ip' ? 'قدرة سويتش PoE المطلوبة' : 'الباور سبلاي المطلوب (12V)'}</div>
          <div class="text-xl font-black text-amber mt-1">${c.sysMode === 'ip' ? `${poeWatts} Watt` : `${ampsNeeded} Amp`}</div>
          <div class="text-xs text-muted">شامل هامش أمان 20%</div>
        </div>
        <div class="elevated p-3">
          <div class="text-xs text-sub">تقدير الكابلات واللفات</div>
          <div class="text-xl font-black mt-1">${cableMeters} متر</div>
          <div class="text-xs text-muted">${rollsNeeded} ${c.sysMode === 'ip' ? 'كرتونة Cat6 (305م)' : 'لفة RG59 (100م)'}</div>
        </div>
      </div>
    </div>

    <button class="btn btn-success btn-lg w-full" onclick="createQuoteFromCalc(${c.cameras}, ${rollsNeeded})">
      ${icon('quotations', 16)} تحويل المواصفات المختارة إلى عرض سعر فوري
    </button>
  `;
};

window.createQuoteFromCalc = function (cams, rolls) {
  const db = APP.db;
  const pickById = (elId) => {
    const id = document.getElementById(elId)?.value;
    return db.items.find(i => i.id === id) || db.items[0];
  };
  const camItem = pickById('calc-pick-cam');
  const recItem = pickById('calc-pick-rec');
  const hddItem = pickById('calc-pick-hdd');
  const cableItem = pickById('calc-pick-cbl');

  const prefill = [];
  if (camItem) prefill.push({ itemId: camItem.id, name: camItem.name, qty: cams, price: num(camItem.sellPrice), cost: num(camItem.buyPrice) });
  if (recItem) prefill.push({ itemId: recItem.id, name: recItem.name, qty: 1, price: num(recItem.sellPrice), cost: num(recItem.buyPrice) });
  if (hddItem) prefill.push({ itemId: hddItem.id, name: hddItem.name, qty: 1, price: num(hddItem.sellPrice), cost: num(hddItem.buyPrice) });
  if (cableItem) prefill.push({ itemId: cableItem.id, name: cableItem.name, qty: rolls, price: num(cableItem.sellPrice), cost: num(cableItem.buyPrice) });
  openQuotationModal(null, prefill, 'كاميرات مراقبة CCTV / IP');
};

// ============================================================================
// 7. مركز الصيانة وعقود الدعم الفني (Maintenance & AMC)
// ============================================================================
APP.views.maintenance = function (el) {
  const tab = APP._mntTab || 'tickets';
  const db = APP.db;
  const tickets = db.maintenanceTickets || [];
  const amcs = db.amcContracts || [];

  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div class="tabs-bar">
        <button class="tab-btn ${tab === 'tickets' ? 'active' : ''}" onclick="APP._mntTab='tickets'; refreshCurrentView()">${icon('maintenance', 15)} تذاكر الصيانة والأجهزة (${tickets.length})</button>
        <button class="tab-btn ${tab === 'amc' ? 'active' : ''}" onclick="APP._mntTab='amc'; refreshCurrentView()">${icon('invoices', 15)} عقود الصيانة السنوية AMC (${amcs.length})</button>
      </div>
      <div class="flex gap-2">
        ${tab === 'tickets'
          ? `<button class="btn btn-primary" onclick="openNewTicketModal()">${icon('plus', 15)} استلام جهاز / طلب صيانة</button>`
          : `<button class="btn btn-primary" onclick="openNewAmcModal()">${icon('plus', 15)} إبرام عقد صيانة سنوي</button>`}
      </div>
    </div>

    ${tab === 'tickets' ? `
      <div class="card card-pad">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>التذكرة</th><th>العميل</th><th>الجهاز والسيريال</th><th>العطل</th><th>الفني</th><th>التكلفة</th><th>الحالة</th><th>إجراءات</th></tr></thead>
            <tbody>
              ${tickets.map(t => `
                <tr>
                  <td><div class="font-bold">${esc(t.ticketNo)}</div><div class="text-xs text-muted">${esc(t.createdAt)}</div></td>
                  <td><div class="font-bold">${esc(t.customerName)}</div><div class="text-xs text-muted">${esc(t.customerPhone)}</div></td>
                  <td>
                    <div class="font-bold text-xs">${esc(t.deviceType)}</div>
                    <div class="text-xs text-muted">SN: ${esc(t.serialNumber || '-')} ${t.underWarranty ? '<span class="badge badge-green">ضمان</span>' : ''}</div>
                  </td>
                  <td class="text-xs">${esc(t.problem)}</td>
                  <td class="text-xs">${esc(t.technicianName || '-')}</td>
                  <td>
                    <div class="font-bold">${fmtMoney(t.totalCost)}</div>
                    <div class="text-xs ${num(t.paid) >= num(t.totalCost) ? 'text-green' : 'text-amber'}">مدفوع: ${fmtMoney(t.paid)}</div>
                  </td>
                  <td>
                    <select style="width:auto;font-size:11.5px;padding:4px 7px;" onchange="updateTicketStatus('${esc(t.id)}', this.value)">
                      ${TICKET_STATUSES.map(st => `<option ${t.status === st ? 'selected' : ''}>${esc(st)}</option>`).join('')}
                    </select>
                  </td>
                  <td>
                    <div class="flex gap-1">
                      <button class="btn btn-ghost btn-sm" onclick="openEditTicketModal('${esc(t.id)}')">${icon('edit', 13)} قطع غيار/إصلاح</button>
                      <button class="btn btn-whatsapp btn-sm" onclick="sendTicketWhatsApp('${esc(t.id)}')" title="إشعار واتساب">${icon('whatsapp', 13)}</button>
                      <button class="btn btn-ghost btn-sm" onclick="printTicketReceipt('${esc(t.id)}')">${icon('printer', 13)}</button>
                    </div>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="8" class="text-muted text-center p-4">لا توجد تذاكر صيانة</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    ` : `
      <div class="grid grid-2">
        ${amcs.map(a => {
          const daysLeft = Math.ceil((new Date(a.endDate) - new Date()) / 86400000);
          return `
            <div class="card card-pad flex flex-col gap-2">
              <div class="flex justify-between items-start">
                <div>
                  <span class="badge badge-blue">${esc(a.contractNo)}</span>
                  <h3 class="font-black text-base mt-1">${esc(a.customerName)}</h3>
                  <div class="text-xs text-sub">${esc(a.systemCovered)}</div>
                </div>
                <span class="badge ${daysLeft <= 30 ? 'badge-red' : 'badge-green'}">${daysLeft > 0 ? `متبقي ${daysLeft} يوم` : 'منتهي'}</span>
              </div>
              <div class="elevated p-2 grid grid-3 gap-2 text-xs">
                <div><span class="text-muted">المدة</span><div class="font-bold">${esc(a.startDate)} → ${esc(a.endDate)}</div></div>
                <div><span class="text-muted">الزيارات</span><div class="font-bold">${a.completedVisits} / ${a.visitsPerYear} زيارة</div></div>
                <div><span class="text-muted">قيمة العقد</span><div class="font-bold text-accent">${fmtMoney(a.annualFee)}</div></div>
              </div>
              <div class="flex gap-2">
                <button class="btn btn-success btn-sm" onclick="logAmcVisit('${esc(a.id)}')">${icon('check', 14)} تسجيل زيارة صيانة دورية</button>
              </div>
            </div>
          `;
        }).join('') || '<div class="card card-pad text-muted">لا توجد عقود صيانة سنوية</div>'}
      </div>
    `}
  `;
};

window.sendTicketWhatsApp = function (id) {
  const t = (APP.db.maintenanceTickets || []).find(x => x.id === id);
  if (!t) return;
  const company = (APP.db.settings && APP.db.settings.companyName) || 'الأمان تكنولوجي';
  const rem = Math.max(0, num(t.totalCost) - num(t.paid));
  const msg = `مرحباً ${t.customerName}،\nتحديث تذكرة الصيانة رقم ${t.ticketNo} من ${company}:\n- الجهاز: ${t.deviceType}\n- الحالة: ${t.status}\n${t.diagnosis ? `- ما تم: ${t.diagnosis}\n` : ''}- التكلفة الإجمالية: ${fmtMoney(t.totalCost)} (المتبقي: ${fmtMoney(rem)})`;
  sendWhatsAppMessage(t.customerPhone, msg);
};

window.openNewTicketModal = function (serialNumber = '') {
  const db = APP.db;
  const sn = String(serialNumber || '').trim();
  const serialRecord = sn ? (db.serialRegistry || []).find(s => String(s.serial || '').trim().toLowerCase() === sn.toLowerCase()) : null;
  const suggestedDevice = serialRecord ? [serialRecord.deviceType, serialRecord.itemName].filter(Boolean).join(' — ') : '';
  openModal('استلام جهاز صيانة / فتح بلاغ دعم فني', `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">العميل</label><select id="nt-cust">${(db.customers || []).map(c => `<option value="${esc(c.id)}" ${serialRecord && serialRecord.customerId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div><label class="field-label">نوع الجهاز / الموقع</label><input id="nt-dev" type="text" value="${esc(suggestedDevice)}" placeholder="مثال: كاميرا Hikvision أو DVR 8 قنوات"></div>
      <div><label class="field-label">السيريال نمبر (اختياري — يفحص الضمان)</label><input id="nt-sn" type="text" dir="ltr" value="${esc(sn)}" oninput="checkSerialWarrantyHint(this.value)" onblur="checkSerialWarrantyHint(this.value)"></div>
      <div><label class="field-label">الفني المختص</label><select id="nt-tech">${(db.technicians || []).map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></div>
    </div>
    <div id="nt-war-hint" class="text-xs mt-1"></div>
    <div class="mt-2"><label class="field-label">المرفقات (شاحن، شنطة، هارد...)</label><input id="nt-acc" type="text" placeholder="مثال: بالشاحن الأصلي بدون شنطة"></div>
    <div class="mt-2"><label class="field-label">وصف العطل</label><textarea id="nt-prob" rows="2"></textarea></div>
  `, `<button class="btn btn-primary" onclick="saveNewTicket()">حفظ التذكرة</button>`);
  if (sn) checkSerialWarrantyHint(sn);
};

window.checkSerialWarrantyHint = function (sn) {
  const hint = document.getElementById('nt-war-hint');
  if (!hint) return;
  const key = String(sn || '').trim().toLowerCase();
  const hit = key ? (APP.db.serialRegistry || []).find(s => !s.returned && String(s.serial || '').trim().toLowerCase() === key) : null;
  if (!hit) { hint.innerHTML = ''; return; }
  if (hit.status === 'in_stock') {
    hint.innerHTML = `<span class="text-green font-bold">الجهاز مسجل بالمخزن — ${esc(hit.itemName || hit.deviceType || '')}. يبدأ الضمان عند البيع.</span>`;
    return;
  }
  if (!hit.warrantyEnd || hit.warrantyEnd === 'بدون ضمان') {
    hint.innerHTML = `<span class="text-amber font-bold">الجهاز مسجل بالسيريال ${esc(hit.serial)}، لكن لا يوجد تاريخ ضمان مسجل.</span>`;
    return;
  }
  const valid = hit.warrantyEnd >= todayYmd();
  hint.innerHTML = valid
    ? `<span class="text-green font-bold">الجهاز مسجل بفاتورة البيع ${esc(hit.soldInvoiceNo || hit.invoiceNo || '-')} والضمان ساري حتى ${esc(hit.warrantyEnd)}</span>`
    : `<span class="text-amber font-bold">الجهاز مسجل بفاتورة البيع ${esc(hit.soldInvoiceNo || hit.invoiceNo || '-')} والضمان منتهي (${esc(hit.warrantyEnd)})</span>`;
};

window.saveNewTicket = function () {
  const db = APP.db;
  const sn = document.getElementById('nt-sn').value.trim();
  const hit = sn ? (db.serialRegistry || []).find(s => !s.returned && String(s.serial || '').trim().toLowerCase() === sn.toLowerCase()) : null;
  const devInput = document.getElementById('nt-dev').value.trim();
  const dev = devInput || (hit ? [hit.deviceType, hit.itemName].filter(Boolean).join(' — ') : '');
  if (!dev) return showToast('أدخل نوع الجهاز أو سيريال مسجلاً بالمخزن', 'error');
  const cust = (db.customers || []).find(c => c.id === document.getElementById('nt-cust').value) || (db.customers || [])[0] || { id: 'CUST-00', name: 'عميل نقدي', phone: '' };
  const tech = db.technicians.find(t => t.id === document.getElementById('nt-tech').value) || { id: '', name: '-' };
  const underWarranty = Boolean(hit && hit.status !== 'in_stock' && hit.warrantyEnd && hit.warrantyEnd !== 'بدون ضمان' && hit.warrantyEnd >= todayYmd());

  db.maintenanceTickets.unshift({
    id: uid('MNT'),
    ticketNo: nextDocNumber(db.maintenanceTickets, 'ticketNo', 'SRV-', 501, 0, true),
    createdAt: todayYmd(),
    customerId: cust.id,
    customerName: cust.name,
    customerPhone: cust.phone,
    deviceType: dev,
    serialNumber: sn,
    accessories: document.getElementById('nt-acc').value.trim(),
    problem: document.getElementById('nt-prob').value.trim(),
    diagnosis: '',
    technicianId: tech.id,
    technicianName: tech.name,
    status: 'تم الاستلام',
    underWarranty,
    partsUsed: [],
    laborFee: 0,
    totalCost: 0,
    paid: 0,
    notes: ''
  });
  saveDb();
  closeModal();
  refreshCurrentView();
  showToast('تم فتح تذكرة الصيانة بنجاح', 'success');
};

window.updateTicketStatus = function (id, status) {
  const t = (APP.db.maintenanceTickets || []).find(x => x.id === id);
  if (!t) return;
  t.status = status;
  saveDb();
  showToast(`حالة التذكرة ${t.ticketNo}: ${status}`, 'success');
};

window.openEditTicketModal = function (id) {
  const db = APP.db;
  const t = db.maintenanceTickets.find(x => x.id === id);
  if (!t) return;
  openModal(`تفاصيل وإصلاح التذكرة ${t.ticketNo}`, `
    <div class="mb-2 text-sm font-bold">${esc(t.deviceType)} — ${esc(t.customerName)}</div>
    <div class="mb-3"><label class="field-label">تقرير الفحص والإصلاح</label><textarea id="et-diag" rows="2">${esc(t.diagnosis)}</textarea></div>
    <div class="elevated p-3 mb-3">
      <label class="field-label">صرف قطعة غيار من المخزن للتذكرة</label>
      <div class="flex gap-2">
        <select id="et-part" style="flex:1;">${(db.items || []).map(i => `<option value="${esc(i.id)}">${esc(i.name)} (${fmtMoney(i.sellPrice)})</option>`).join('')}</select>
        <button class="btn btn-primary btn-sm" onclick="addPartToTicket('${esc(t.id)}')">${icon('plus', 14)} صرف قطعة</button>
      </div>
      <div class="mt-2 text-xs">
        ${(t.partsUsed || []).map(p => `<div>• ${esc(p.name)} × ${p.qty} = ${fmtMoney(num(p.qty) * num(p.price))}</div>`).join('') || '<span class="text-muted">لم تصرف قطع غيار</span>'}
      </div>
    </div>
    <div class="grid grid-3 gap-2">
      <div><label class="field-label">أجرة الصيانة والمصنعية</label><input id="et-labor" type="number" min="0" value="${num(t.laborFee)}"></div>
      <div><label class="field-label">تحصيل مبلغ جديد (المدفوع حالياً ${fmtMoney(t.paid)})</label><input id="et-pay" type="number" min="0" value="0"></div>
      <div><label class="field-label">الخزينة المستلمة</label><select id="et-acc">${(db.accounts || []).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></div>
    </div>
  `, `<button class="btn btn-success" onclick="saveTicketEdit('${esc(t.id)}')">${icon('save', 15)} حفظ التحديثات</button>`);
};

window.addPartToTicket = function (id) {
  const db = APP.db;
  const t = db.maintenanceTickets.find(x => x.id === id);
  const item = db.items.find(i => i.id === document.getElementById('et-part').value);
  if (!t || !item) return;
  const diagEl = document.getElementById('et-diag');
  const laborEl = document.getElementById('et-labor');
  if (diagEl) t.diagnosis = diagEl.value.trim();
  if (laborEl) t.laborFee = num(laborEl.value);
  if (num(item.stock) <= 0) {
    showToast(`تنبيه: رصيد (${item.name}) صفر في المخزن`, 'warn');
  }
  item.stock = num(item.stock) - 1;
  t.partsUsed.push({ itemId: item.id, name: item.name, qty: 1, price: num(item.sellPrice), cost: num(item.buyPrice) });
  const partsSum = t.partsUsed.reduce((s, p) => s + num(p.qty) * num(p.price), 0);
  t.totalCost = partsSum + num(t.laborFee);
  saveDb();
  closeModal();
  openEditTicketModal(id);
  showToast('تم صرف القطعة وخصمها من المخزن', 'success');
};

window.saveTicketEdit = function (id) {
  const t = APP.db.maintenanceTickets.find(x => x.id === id);
  if (!t) return;
  t.diagnosis = document.getElementById('et-diag').value.trim();
  t.laborFee = num(document.getElementById('et-labor').value);
  const partsSum = (t.partsUsed || []).reduce((s, p) => s + num(p.qty) * num(p.price), 0);
  t.totalCost = partsSum + t.laborFee;
  const newPay = num(document.getElementById('et-pay').value);
  const accId = document.getElementById('et-acc')?.value || 'ACC-CASH';
  if (newPay > 0) {
    t.paid = num(t.paid) + newPay;
    recordTreasuryTx('in', accId, newPay, 'إيرادات صيانة', t.ticketNo, `${t.customerName} — ${t.deviceType}`);
  }
  saveDb();
  closeModal();
  refreshCurrentView();
  showToast('تم تحديث تذكرة الصيانة', 'success');
};

window.printTicketReceipt = function (id) {
  const t = (APP.db.maintenanceTickets || []).find(x => x.id === id);
  if (!t) return;
  const s = APP.db.settings;
  printHtmlDocument(`
    <div style="text-align:center;border-bottom:1px dashed #000;padding-bottom:6px;margin-bottom:6px;">
      <div style="font-weight:900;font-size:14px;">${esc(s.companyName)}</div>
      <div style="font-size:11px;">إيصال استلام / تسليم صيانة</div>
      <div style="font-size:10px;">${esc(s.phone)}</div>
    </div>
    <div style="font-size:11.5px;line-height:1.7;">
      <div><strong>رقم التذكرة:</strong> ${esc(t.ticketNo)} | <strong>التاريخ:</strong> ${esc(t.createdAt)}</div>
      <div><strong>العميل:</strong> ${esc(t.customerName)} (${esc(t.customerPhone)})</div>
      <div><strong>الجهاز:</strong> ${esc(t.deviceType)}</div>
      <div><strong>السيريال:</strong> ${esc(t.serialNumber || '-')}</div>
      <div><strong>المرفقات:</strong> ${esc(t.accessories || '-')}</div>
      <div><strong>العطل:</strong> ${esc(t.problem)}</div>
      ${t.diagnosis ? `<div><strong>التشخيص:</strong> ${esc(t.diagnosis)}</div>` : ''}
      <div><strong>الحالة:</strong> ${esc(t.status)}</div>
      <div style="border-top:1px dashed #000;margin-top:6px;padding-top:6px;">
        <strong>إجمالي التكلفة:</strong> ${fmtMoney(t.totalCost)} | <strong>المدفوع:</strong> ${fmtMoney(t.paid)}
      </div>
    </div>
  `, true);
};

window.openNewAmcModal = function () {
  const db = APP.db;
  openModal('إبرام عقد صيانة دوري (AMC)', `
    <div class="grid grid-2 gap-3">
      <div><label class="field-label">العميل / الشركة</label><select id="amc-cust">${(db.customers || []).map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></div>
      <div><label class="field-label">الأنظمة المشمولة بالعقد</label><input id="amc-sys" type="text" placeholder="مثال: 16 كاميرا + إنذار حريق + بصمة"></div>
      <div><label class="field-label">تاريخ البداية</label><input id="amc-start" type="date" value="${todayYmd()}"></div>
      <div><label class="field-label">تاريخ الانتهاء</label><input id="amc-end" type="date" value="${addMonthsYmd(todayYmd(), 12)}"></div>
      <div><label class="field-label">عدد الزيارات السنوية</label><input id="amc-vis" type="number" min="1" value="12"></div>
      <div><label class="field-label">قيمة العقد السنوية</label><input id="amc-fee" type="number" min="0" value="12000"></div>
      <div style="grid-column:1/-1;"><label class="field-label">الحساب المستلم</label><select id="amc-acc">${(db.accounts || []).map(a => `<option value="${esc(a.id)}" ${a.id === 'ACC-BANK' ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
    </div>
  `, `<button class="btn btn-primary" onclick="saveNewAmc()">حفظ العقد</button>`);
};

window.saveNewAmc = function () {
  const db = APP.db;
  const cust = (db.customers || []).find(c => c.id === document.getElementById('amc-cust').value) || (db.customers || [])[0] || { id: 'CUST-00', name: 'عميل نقدي' };
  const fee = num(document.getElementById('amc-fee').value);
  const accId = document.getElementById('amc-acc')?.value || 'ACC-BANK';
  const cNo = nextDocNumber(db.amcContracts, 'contractNo', 'AMC-2026-', 1, 2, true);
  db.amcContracts.unshift({
    id: uid('AMC'),
    contractNo: cNo,
    customerId: cust.id,
    customerName: cust.name,
    systemCovered: document.getElementById('amc-sys').value.trim() || 'أنظمة أمنية متكاملة',
    startDate: document.getElementById('amc-start').value,
    endDate: document.getElementById('amc-end').value,
    visitsPerYear: num(document.getElementById('amc-vis').value),
    completedVisits: 0,
    annualFee: fee,
    paid: fee,
    status: 'نشط',
    notes: ''
  });
  if (fee > 0) recordTreasuryTx('in', accId, fee, 'عقود صيانة AMC', cNo, cust.name);
  saveDb();
  closeModal();
  refreshCurrentView();
  showToast('تم حفظ عقد الصيانة السنوي', 'success');
};

window.logAmcVisit = function (id) {
  const a = (APP.db.amcContracts || []).find(x => x.id === id);
  if (!a) return;
  a.completedVisits = num(a.completedVisits) + 1;
  saveDb();
  refreshCurrentView();
  showToast(`تم تسجيل الزيارة رقم ${a.completedVisits} للعقد ${a.contractNo}`, 'success');
};
