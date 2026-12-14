'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ignore = fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8');
for (const pattern of ['*.pem', '*.jks', '*.keystore', 'admin-tools/keys/', '.env']) {
  assert.ok(ignore.includes(pattern), '.gitignore must exclude ' + pattern);
}
console.log('PASS secret hygiene: private PEM keys, Android signing stores, admin key folder, and env files are ignored');
