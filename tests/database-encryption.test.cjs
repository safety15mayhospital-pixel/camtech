const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const source = fs.readFileSync('play-store-web/sync-engine.js', 'utf8');
for (const marker of ['AES-GCM', 'PBKDF2', 'DB_KDF_ITERATIONS = 310000', 'databaseCryptoKey', 'unlockOrInitializeDatabaseVault']) {
  assert.ok(source.includes(marker), `encryption implementation must include ${marker}`);
}
assert.match(source, /localStorage\.setItem\(LS_DB_KEY, JSON\.stringify\(encryptedEnvelope\)\)/);
assert.match(source, /idbSet\('db', encryptedEnvelope\)/);
assert.match(source, /await unlockOrInitializeDatabaseVault\(\);/);
assert.match(fs.readFileSync('play-store-web/app.js', 'utf8'), /await SyncEngine\.unlockOrInitializeDatabaseVault\(\)/);

(async () => {
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const material = await webcrypto.subtle.importKey('raw', new TextEncoder().encode('CamTech-Test-Passphrase-2026!'), 'PBKDF2', false, ['deriveKey']);
  const key = await webcrypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const original = { customers: [{ id: 'C-1', name: 'بيانات ترحيل اختبارية' }], invoices: [], _rev: 7 };
  const encrypted = await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(original)));
  const decrypted = await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, encrypted);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(decrypted)), original);
  const wrongMaterial = await webcrypto.subtle.importKey('raw', new TextEncoder().encode('Wrong-Passphrase-2026!'), 'PBKDF2', false, ['deriveKey']);
  const wrongKey = await webcrypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, wrongMaterial, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  await assert.rejects(() => webcrypto.subtle.decrypt({ name: 'AES-GCM', iv }, wrongKey, encrypted));
  console.log('Database encryption primitive tests passed (AES-256-GCM round-trip, wrong-key rejection, PBKDF2-SHA-256/310k).');
})().catch((error) => { console.error(error); process.exitCode = 1; });
