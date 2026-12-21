const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('play-store-web/app.js', 'utf8');
const match = source.match(/function getPinLength\(user\) \{[\s\S]*?\n\}/);
assert.ok(match, 'getPinLength helper must exist');
const sandbox = {};
vm.runInNewContext(`${match[0]}\nthis.getPinLength = getPinLength;`, sandbox);
const getPinLength = sandbox.getPinLength;

for (const length of [4, 5, 6, 8, 12]) {
  assert.equal(getPinLength({ pinHash: { length } }), length);
}
for (const user of [null, {}, { pinHash: {} }, { pinHash: { length: 3 } }, { pinHash: { length: 13 } }, { pinHash: { length: 4.5 } }]) {
  assert.equal(getPinLength(user), 4);
}
assert.match(source, /const maxLen = getPinLength\(u\);/);
assert.match(source, /function validNewPin\\(pin\\) \\{\\s*return \\/\\^\\\\d\\{4\\}\\$\\/\\.test/);
assert.ok(source.includes('maxlength="4" placeholder="4 أرقام"'));
assert.ok(source.includes('يجب أن يكون الرمز 4 أرقام بالضبط.'));
assert.match(source, /const targetLen = getPinLength\(u\);/);
const verifyStart = source.indexOf('async function verifyPinHash(');
const verifyEnd = source.indexOf('\nfunction validNewPin', verifyStart);
assert.ok(verifyStart >= 0 && verifyEnd > verifyStart, 'verifyPinHash implementation must exist');
const verifySource = source.slice(verifyStart, verifyEnd);
assert.match(verifySource, /iterations < 100000 \|\| iterations > 1000000/);
assert.match(verifySource, /saltBytes.length !== 16/);
assert.match(verifySource, /expectedHash.length !== 32/);
console.log('PIN regression tests passed (exactly 4 digits for new PINs; legacy PIN lengths remain readable).');
