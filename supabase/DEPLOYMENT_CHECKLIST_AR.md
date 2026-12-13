# إعداد CamTech Cloud والتراخيص (دليل النشر)

> هذه الخطوات تحتاج مشروع Supabase يملكه صاحب CamTech. لا يمكن إنشاء المشروع أو الموافقة على شروطه أو إضافة أسراره من داخل GitHub؛ لا تضع أي مفتاح سري في المستودع أو ترسله في المحادثات.

## 1) إنشاء مشروع Supabase
1. افتح https://supabase.com/dashboard وأنشئ مشروعًا جديدًا.
2. احتفظ بـ Project URL وProject Reference فقط.
3. من SQL Editor نفّذ بالترتيب:
   - `migrations/202612130001_camtech_multitenant_rls.sql`
   - `migrations/202612130002_device_licensing.sql`
   - `migrations/202612130003_company_branches.sql`
4. تحقق من ظهور الجداول: `camtech_companies`, `camtech_company_members`, `camtech_encrypted_sync_state`, `camtech_security_audit`, `camtech_device_licenses`, `camtech_licensed_devices`, `camtech_branches`, `camtech_member_branches`.

## 2) نشر Edge Function
من جهاز موثوق عليه Supabase CLI، سجّل الدخول واربط مجلد المشروع بمشروع Supabase ثم نفّذ:
```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy device-licensing
```

من Supabase Dashboard > Edge Functions > Secrets أضف:
- `SUPABASE_URL`: Project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: مفتاح service_role من إعدادات المشروع؛ يبقى على الخادم فقط.
- `CAMTECH_OWNER_USER_IDS`: UUID حساب/حسابات مالك CamTech بعد إنشاء حساب Auth.
- `LICENSE_FINGERPRINT_PEPPER`: سر عشوائي طويل مستقل (32 بايت عشوائية على الأقل).

لا تضع service_role أو pepper في HTML أو JavaScript أو Android/Windows أو GitHub.

## 3) تهيئة حساب المالك
1. أنشئ حساب Auth مخصصًا لمالك CamTech.
2. انسخ UUID المستخدم إلى سر `CAMTECH_OWNER_USER_IDS` (قائمة UUID مفصولة بفواصل).
3. سجّل الدخول إلى لوحة المالك: `owner-admin/index.html` بعد استضافتها على HTTPS.
4. أدخل Project URL وanon/publishable key فقط. لا تستخدم service_role في لوحة المتصفح.

## 4) تسلسل تفعيل عميل
1. أنشئ الشركة والعضوية من مسار إنشاء الشركة في التطبيق بعد ربط Auth.
2. أنشئ/فعّل الترخيص من لوحة المالك، واضبط تاريخ البداية والنهاية والمقاعد.
3. يسجل عضو الشركة دخوله ويطلب تفعيل الجهاز.
4. يظل الجهاز pending حتى يعتمد المالك الطلب.
5. بعد الاعتماد، يجب أن يتحقق التطبيق من حالة الجهاز قبل السماح بالدخول والمزامنة.

## 5) حدود النسخة الحالية (لا تعتبرها جاهزة للإنتاج)
- migrations وEdge Function ولوحة المالك موجودة في المستودع، لكنها لا تصبح فعالة حتى تنفيذ خطوات النشر أعلاه.
- تكامل التطبيق مع Supabase Auth وطلب تفعيل الجهاز وفرض المنع على مستوى واجهة التطبيق لم يكتمل بعد.
- بصمة الجهاز الحالية معرف تثبيت محلي، وليست hardware attestation؛ يمكن أن تتغير عند مسح بيانات التطبيق أو نسخها.
- يجب إضافة اختبار تكامل، مراقبة أخطاء، audit logging ومراجعة صلاحيات قبل تشغيل بيانات العملاء الحقيقية.
- قاعدة المزامنة الحالية تخزن envelope مشفرًا على مستوى الشركة؛ لا تفرض صلاحيات CRUD أو عزل بيانات كل فرع داخل السجلات المشفرة.
- ترحيل `202612130003_company_branches.sql` ينشئ فرعاً رئيسياً لكل شركة ويتيح تعيين الموظفين للفروع، لكنه لا يطبق بعد فلترة سجلات الفواتير والمخزون حسب الفرع داخل التطبيق. لا تستخدمه كدليل على اكتمال عزل الفروع.
- السعر المعتمد للجهاز الإضافي في لوحة الإدارة: 1000 جنيه مصري. دورية التحصيل يجب تحديدها تعاقديًا ولا يفترضها النظام.

## 6) اختبارات قبول مطلوبة قبل الإنتاج
- عضو شركة A لا يستطيع قراءة أو تعديل شركة B.
- جهاز pending/rejected/revoked لا يحصل على صلاحية تشغيل/مزامنة.
- الترخيص الموقوف أو قبل تاريخ البداية أو بعد الانتهاء يرفض الطلبات.
- لا يمكن اعتماد أجهزة أكثر من إجمالي المقاعد.
- لا يمكن تقليل المقاعد إلى أقل من عدد الأجهزة النشطة.
- اعتماد جهاز على Windows لا يعتمد نسخة Android تلقائيًا.
- إلغاء جهاز يمنع استخدامه بعد إعادة الفحص.
- لا يظهر service_role أو pepper في ملفات العميل أو سجلات المتصفح.
