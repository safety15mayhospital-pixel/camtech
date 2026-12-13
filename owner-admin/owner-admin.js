'use strict';
(() => {
  let client = null;
  let companies = [];
  let licenses = [];
  let devices = [];
  const $ = (id) => document.getElementById(id);
  const msg = (text, bad = false) => {
    $('message').textContent = text;
    $('message').className = 'notice ' + (bad ? 'bad' : 'good');
  };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const call = async (action, payload = {}) => {
    const { data, error } = await client.functions.invoke('device-licensing', {
      body: { action, ...payload }
    });
    if (error) throw error;
    if (data && data.error) throw new Error(data.error);
    return data;
  };
  function selectedCompany() { return companies.find(c => c.id === $('company').value); }
  function renderCompanies() {
    const old = $('company').value;
    $('company').innerHTML = companies.map(c =>
      '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>').join('');
    if (companies.some(c => c.id === old)) $('company').value = old;
    fillLicense();
  }
  function fillLicense() {
    const c = selectedCompany();
    const l = licenses.find(x => x.company_id === (c && c.id));
    $('licenseStatus').value = l?.status || 'pending';
    $('starts').value = l?.starts_at ? l.starts_at.slice(0,10) : '';
    $('expires').value = l?.expires_at ? l.expires_at.slice(0,10) : '';
    $('included').value = l?.included_devices ?? 1;
    $('extra').value = l?.paid_extra_devices ?? 0;
    $('notes').value = l?.notes || '';
  }
  function renderDevices() {
    const names = new Map(companies.map(c => [c.id, c.name]));
    if (!devices.length) { $('devices').textContent = 'لا توجد أجهزة مسجلة حتى الآن.'; return; }
    $('devices').innerHTML = '<table><thead><tr><th>العميل</th><th>اسم الجهاز</th><th>النظام</th><th>الحالة</th><th>آخر طلب</th><th>الإجراء</th></tr></thead><tbody>' +
      devices.map(d => '<tr><td>' + esc(names.get(d.company_id) || d.company_id) +
      '</td><td>' + esc(d.device_label) + '</td><td>' + esc(d.platform) +
      '</td><td><span class="status">' + esc(d.status) + '</span></td><td>' +
      esc(d.requested_at ? new Date(d.requested_at).toLocaleString('ar-EG') : '-') +
      '</td><td>' +
      (d.status === 'pending' ? '<button data-id="' + esc(d.id) + '" data-decision="active">اعتماد</button><button class="danger" data-id="' + esc(d.id) + '" data-decision="rejected">رفض</button>' : '') +
      (d.status === 'active' ? '<button class="danger" data-id="' + esc(d.id) + '" data-decision="revoked">تعطيل</button>' : '') +
      '</td></tr>').join('') + '</tbody></table>';
    $('devices').querySelectorAll('button[data-id]').forEach(btn => btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        await call('owner_decide_device', { device_id: btn.dataset.id, decision: btn.dataset.decision });
        msg('تم تحديث حالة الجهاز.');
        await refresh();
      } catch (e) { msg(e.message || 'تعذر تحديث الجهاز', true); btn.disabled = false; }
    }));
  }
  async function refresh() {
    if (!client) return;
    const [co, dv] = await Promise.all([
      call('owner_list_companies'), call('owner_list_devices')
    ]);
    companies = co.companies || [];
    licenses = co.licenses || [];
    devices = dv.devices || [];
    renderCompanies();
    renderDevices();
    $('app').style.display = 'block';
    msg('تم تحديث بيانات العملاء والأجهزة.');
  }
  $('connect').addEventListener('click', async () => {
    const url = $('url').value.trim(), key = $('key').value.trim();
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) || !key) {
      msg('أدخل رابط المشروع ومفتاح النشر العام الصحيحين.', true); return;
    }
    client = window.supabase.createClient(url, key);
    $('login').style.display = 'block';
    $('setup').style.display = 'none';
    msg('تم إعداد الاتصال. سجّل الدخول بحساب مالك CamTech.');
  });
  $('signin').addEventListener('click', async () => {
    try {
      const { error } = await client.auth.signInWithPassword({
        email: $('email').value.trim(), password: $('password').value
      });
      if (error) throw error;
      await refresh();
    } catch (e) { msg(e.message || 'فشل تسجيل الدخول', true); }
  });
  $('signout').addEventListener('click', async () => {
    if (client) await client.auth.signOut();
    $('app').style.display = 'none';
    msg('تم تسجيل الخروج.');
  });
  $('refresh').addEventListener('click', () => refresh().catch(e => msg(e.message || 'تعذر تحديث البيانات', true)));
  $('company').addEventListener('change', fillLicense);
  $('saveLicense').addEventListener('click', async () => {
    const c = selectedCompany();
    if (!c) { msg('اختر عميلاً أولاً.', true); return; }
    const included = Number($('included').value), extra = Number($('extra').value);
    if (!Number.isInteger(included) || included < 1 || !Number.isInteger(extra) || extra < 0) {
      msg('عدد الأجهزة غير صحيح.', true); return;
    }
    try {
      await call('owner_set_license', {
        company_id: c.id, status: $('licenseStatus').value,
        starts_at: $('starts').value || null, expires_at: $('expires').value || null,
        notes: $('notes').value
      });
      await call('owner_set_seats', {
        company_id: c.id, included_devices: included, paid_extra_devices: extra
      });
      msg('تم حفظ الاشتراك وعدد الأجهزة.');
      await refresh();
    } catch (e) { msg(e.message || 'تعذر حفظ الترخيص', true); }
  });
})();