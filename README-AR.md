# أداة إصدار تراخيص CamTech

هذه أداة إدارية تعمل دون اتصال، وليست خادم اشتراكات أو بوابة دفع.

## 1) إنشاء مفاتيح Ed25519 مرة واحدة

```bash
node admin-tools/license-issuer.js keygen camtech-license-private.pem camtech-license-public.pem
```

احتفظ بالمفتاح الخاص `camtech-license-private.pem` في جهاز إداري آمن ونسخة احتياطية مشفرة. لا تضعه داخل `play-store-web` أو على الاستضافة أو في Git.

انسخ قيمة `Public SPKI DER base64` التي تظهر في الطرفية إلى المتغير `PUBLIC_KEY_SPKI_B64` في `play-store-web/licensing.js`، ثم أعد بناء/نشر ملفات الويب.

## 2) إصدار ترخيص

انسخ `license-payload.template.json` إلى ملف جديد، وغيّر كل القيم التجريبية. التواريخ Unix milliseconds. يجب أن يكون `deviceId` مطابقاً لكود الجهاز الذي يظهر في شاشة التفعيل.

```bash
node admin-tools/license-issuer.js issue camtech-license-private.pem customer-license.json
```

انسخ ناتج الأمر كاملاً إلى حقل التفعيل داخل CamTech.

## 3) أنواع الخطط

القيم المقبولة: `trial`, `monthly`, `annual`, `lifetime`. يحدد `expiresAt` الصلاحية الفعلية؛ لذلك لا تستخدم `lifetime` مع تاريخ انتهاء قريب. `offlineGraceDays` من 0 إلى 30.

## تنبيه تشغيلي

لا تضع المفتاح الخاص في التطبيق أو ZIP المخصص للعملاء. لا تشارك ملفات الترخيص بين الأجهزة لأن الترخيص مربوط بـ `deviceId`. هذا الإصدار يوفر توقيعاً محلياً وفترة سماح Offline، لكنه لا يوفر إدارة اشتراكات مركزية أو إلغاء فورياً أو بوابة دفع أو حماية قطعية من التلاعب بساعة جهاز يسيطر عليه المستخدم.
