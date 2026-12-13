#!/usr/bin/env node
// Offline Ed25519 license issuer. Keep the private key outside the deployed app and restrict access.
const fs = require('node:fs');
const crypto = require('node:crypto');
const args = process.argv.slice(2);
const b64url = b => Buffer.from(b).toString('base64url');
function usage(){ console.log('Commands:\n  node license-issuer.js keygen <private.pem> <public.pem>\n  node license-issuer.js issue <private.pem> <payload.json>'); }
if (args[0] === 'keygen') {
  if (!args[1] || !args[2]) return usage();
  const pair = crypto.generateKeyPairSync('ed25519');
  fs.writeFileSync(args[1], pair.privateKey.export({type:'pkcs8',format:'pem'}), {mode:0o600, flag:'wx'});
  fs.writeFileSync(args[2], pair.publicKey.export({type:'spki',format:'pem'}), {flag:'wx'});
  console.log('Public SPKI DER base64 (configure in licensing.js):');
  console.log(pair.publicKey.export({type:'spki',format:'der'}).toString('base64'));
} else if (args[0] === 'issue') {
  if (!args[1] || !args[2]) return usage();
  const key = crypto.createPrivateKey(fs.readFileSync(args[1]));
  const p = JSON.parse(fs.readFileSync(args[2], 'utf8'));
  const fields = ['v','licenseId','companyId','deviceId','plan','issuedAt','expiresAt','offlineGraceDays'];
  if (Object.keys(p).some(k=>!fields.includes(k)) || fields.some(k=>!(k in p))) throw Error('Payload fields must exactly match schema');
  const payload = JSON.stringify(Object.fromEntries(fields.map(k=>[k,p[k]])));
  const sig = crypto.sign(null, Buffer.from(payload), key);
  console.log(b64url(Buffer.from(payload))+'.'+b64url(sig));
} else usage();
