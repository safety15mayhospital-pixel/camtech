const fs = require('node:fs');
const assert = require('node:assert/strict');
const workflow = fs.readFileSync('.github/workflows/build-android.yml', 'utf8');
const guide = fs.readFileSync('ANDROID-RELEASE-GUIDE-AR.md', 'utf8');
const html = fs.readFileSync('play-store-web/index.html', 'utf8');
const manifestBytes = fs.readFileSync('play-store-web/manifest.json');
const manifest = JSON.parse(manifestBytes.toString('utf8').replace(/^\uFEFF/, ''));

assert.match(workflow, /debug-apk/);
assert.match(workflow, /release-apk/);
assert.match(workflow, /release-aab/);
assert.match(workflow, /@capacitor\/android@\$\{CAPACITOR_VERSION\}/);
assert.match(workflow, /ANDROID_KEYSTORE_BASE64/);
assert.match(workflow, /CAMTECH_KEYSTORE_PATH/);
assert.match(workflow, /setAttr\('android:allowBackup', 'false'\)/);
assert.match(workflow, /setAttr\('android:usesCleartextTraffic', 'true'\)/);
assert.match(workflow, /existing LAN sync server uses http/);
assert.match(workflow, /apksigner.*verify/);
assert.match(workflow, /jarsigner -verify/);
assert.match(workflow, /sha256sum dist/);
assert.match(guide, /لم يتم إنتاج APK\/AAB محلياً/);
assert.match(html, /dir="rtl"/);
assert.equal(manifest.short_name, 'CamTech');
for (const file of ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) {
  assert.ok(fs.existsSync(`play-store-web/${file}`), `Missing ${file}`);
}
console.log('Android build configuration checks: PASS (17 assertions)');
