'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', 'play-store-web');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const finance = fs.readFileSync(path.join(root, 'modules-finance.js'), 'utf8');
const seed = fs.readFileSync(path.join(root, 'db-seed.js'), 'utf8');
const checks = [
  ['unknown roles fail closed', /hasOwnProperty\.call\(ROLE_ALLOWED_VIEWS, role\)\) return false/.test(app)],
  ['empty user list does not create synthetic admin', /role: 'none'/.test(app)],
  ['administrator guard exists', /function requireAdmin\(/.test(app)],
  ['create/edit user handler is guarded', /window\.saveManagedUser = function[\s\S]*?requireAdmin\('إدارة المستخدمين'\)/.test(app)],
  ['PIN management is guarded', /window\.setUserPin = function[\s\S]*?requireAdmin\('إدارة رموز PIN'\)/.test(app)],
  ['delete prevents removing primary admin', /user\.id === 'u_admin'/.test(app)],
  ['delete prevents removing active user', /user\.id === \(APP\.db\.settings \|\| \{\}\)\.activeUserId/.test(app)],
  ['last administrator is protected', /لا يمكن حذف آخر مدير بالنظام/.test(app) && /لا يمكن سحب صلاحية آخر مدير بالنظام/.test(app)],
  ['settings exposes user management controls', /openUserEditor\(\)/.test(finance) && /deleteManagedUser/.test(finance)],
  ['existing seed roles remain present', /role: "admin"/.test(seed)]
];
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) process.exitCode = 1; }
