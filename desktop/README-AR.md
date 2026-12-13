# نسخة CamTech للكمبيوتر (Windows)

يتم إنشاء مثبت Windows بصيغة EXE باستخدام Electron وelectron-builder.

## البناء المحلي

من مجلد desktop:

```powershell
npm install
New-Item -ItemType Directory -Force app | Out-Null
Copy-Item ..\play-store-web\* app\ -Recurse -Force
npm run dist:win
```

ينتج ملف التثبيت داخل `desktop/dist/`.

## ملاحظات

- البناء الحالي يستهدف Windows x64.
- التطبيق يعمل داخل نافذة سطح مكتب ويحمّل ملفات الويب المضمنة محلياً.
- يلزم اتصال إنترنت للميزات التي تعتمد على خدمات خارجية مثل Google Fonts أو تسجيل الدخول/المزامنة السحابية.
- ملف EXE غير موقّع بشهادة Windows Code Signing؛ قد يعرض Windows SmartScreen تحذيراً عند أول تشغيل.
- هذه الحزمة لا تثبت خدمة خلفية أو قاعدة بيانات خادم محلية؛ سلوك التخزين والمزامنة هو سلوك تطبيق الويب نفسه.
