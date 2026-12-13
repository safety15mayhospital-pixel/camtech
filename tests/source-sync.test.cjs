'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const web = path.join(root, 'play-store-web');
const mirroredFiles = [
  'index.html',
  'app.js',
  'sync-engine.js',
  'db-seed.js',
  'modules-finance.js',
  'modules-inventory.js',
  'modules-projects.js',
  'modules-sales.js',
  'styles.css',
  'enhancements.css',
  'manifest.json',
  'icons.js',
  'licensing.js',
  'tenant-cloud.js',
  'tenant-sync.js',
  'sw.js'
];

for (const file of mirroredFiles) {
  const canonical = fs.readFileSync(path.join(root, file), 'utf8');
  const deployed = fs.readFileSync(path.join(web, file), 'utf8');
  assert.equal(deployed, canonical, `play-store-web/${file} must match the canonical root source`);
}
const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
for (const asset of ['/tenant-cloud.js', '/tenant-sync.js']) {
  assert.ok(serviceWorker.includes(asset), `service worker must precache ${asset}`);
}
console.log(`Source mirror checks passed (${mirroredFiles.length} files) and tenant sync modules are precached.`);
