'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const windows = fs.readFileSync(path.join(root, '.github/workflows/build-windows.yml'), 'utf8');
const android = fs.readFileSync(path.join(root, '.github/workflows/build-android.yml'), 'utf8');
const version = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
const desktop = JSON.parse(fs.readFileSync(path.join(root, 'desktop/package.json'), 'utf8'));

assert.match(windows, /workflow_dispatch:[\s\S]*?publish_release:[\s\S]*?default: false/);
assert.match(windows, /Refuse to overwrite an existing release tag/);
assert.ok(windows.includes("GITHUB_REF -ne 'refs/heads/main'"));
assert.ok(windows.includes("github.ref == 'refs/heads/main'"));
assert.match(windows, /github\.event_name == 'workflow_dispatch' && inputs\.publish_release == true/);
assert.match(windows, /overwrite_files:\s*false/);
assert.match(windows, /target_commitish:\s*\$\{\{\s*github\.sha\s*\}\}/);
assert.doesNotMatch(windows, /overwrite_files:\s*true/);

assert.match(android, /secrets\.ANDROID_STORE_PASSWORD/);
assert.doesNotMatch(android, /ANDROID_KEYSTORE_PASSWORD/);
assert.ok(android.includes("default: '1.0.4'"));
assert.ok(android.includes("default: '4'"));
assert.equal(version.version, '1.0.4');
assert.equal(version.androidVersionCode, 4);
assert.equal(desktop.version, version.version);

console.log('PASS release workflow guards: manual publish opt-in, immutable tags/assets, consistent Android signing secret');
