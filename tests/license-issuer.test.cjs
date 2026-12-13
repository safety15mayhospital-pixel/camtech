const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
(async () => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'camtech-license-'));
 try {
  const priv = path.join(dir, 'private.pem'), pub = path.join(dir, 'public.pem'), payloadFile = path.join(dir, 'payload.json');
  execFileSync(process.execPath, ['admin-tools/license-issuer.js', 'keygen', priv, pub], {stdio:'pipe'});
  const publicKey = crypto.createPublicKey(fs.readFileSync(pub));
  const spkiB64 = publicKey.export({type:'spki',format:'der'}).toString('base64');
  const payload = {v:1,licenseId:'LIC_12345678',companyId:'COMP_1234',deviceId:'CT-ABCD-EFGH',plan:'annual',issuedAt:Date.now()-1000,expiresAt:Date.now()+86400000,offlineGraceDays:7};
  fs.writeFileSync(payloadFile, JSON.stringify(payload));
  const code = execFileSync(process.execPath, ['admin-tools/license-issuer.js','issue',priv,payloadFile], {encoding:'utf8'}).trim();
  const [p64,s64] = code.split('.'); const bytes = Buffer.from(p64,'base64url');
  assert.deepEqual(JSON.parse(bytes.toString()), payload);
  assert.equal(crypto.verify(null, bytes, fs.readFileSync(pub), Buffer.from(s64,'base64url')), true);
  const tampered = Buffer.from(bytes); tampered[tampered.length-2] ^= 1;
  assert.equal(crypto.verify(null, tampered, fs.readFileSync(pub), Buffer.from(s64,'base64url')), false);

  const store = new Map();
  const localStorage = {getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
  const productionSource = fs.readFileSync('play-store-web/licensing.js','utf8');
  const appSource = fs.readFileSync('play-store-web/app.js','utf8');
  const indexSource = fs.readFileSync('play-store-web/index.html','utf8');
  assert.doesNotMatch(productionSource, /CONFIGURE_PRODUCTION_ED25519_PUBLIC_KEY/);
  assert.match(productionSource, /const PUBLIC_KEY_SPKI_B64 = '[A-Za-z0-9+/=]+'/);
  assert.doesNotMatch(appSource, /CamTech#2026!AlFath|LICENSE_SECRET|hashLicensePart/);
  assert.match(appSource, /CamTechLicensing\.activate/);
  assert.ok(indexSource.indexOf('licensing.js') < indexSource.indexOf('app.js'), 'licensing verifier must load before app.js');
  const source = productionSource.replace(/const PUBLIC_KEY_SPKI_B64 = '[^']*';/, `const PUBLIC_KEY_SPKI_B64 = '${spkiB64}';`);
  const context = {window:{crypto:crypto.webcrypto},crypto:crypto.webcrypto,localStorage,atob,btoa,TextEncoder,TextDecoder,Uint8Array,JSON,Date,Number,Error,Math};
  vm.runInNewContext(source, context);
  const verified = await context.window.CamTechLicensing.verifyCode(code, payload.deviceId);
  assert.equal(verified.valid, true);
  await assert.rejects(()=>context.window.CamTechLicensing.verifyCode(code,'CT-WRNG-WRNG'),/جهاز آخر/);
  const tamperedCode = p64.slice(0,-1)+'A.'+s64;
  await assert.rejects(()=>context.window.CamTechLicensing.verifyCode(tamperedCode,payload.deviceId));
  console.log('License issuer + WebCrypto verifier tests: PASS (6 assertions; ephemeral test key)');
 } finally { fs.rmSync(dir,{recursive:true,force:true}); }
})().catch(e=>{console.error(e);process.exitCode=1;});
