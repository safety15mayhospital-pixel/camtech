'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

assert.match(app, /workspaceTabStates:\s*\{\}/, 'workspace state must be stored per tab');
assert.match(app, /function duplicateWorkspaceTab\(tabId\)/, 'tabs must support creating an independent instance');
assert.match(app, /function openRecordWorkspaceTab\(recordType, recordId\)/, 'individual business records must open in their own tabs');
assert.match(app, /function openInvoiceWorkspace\(invoiceId\)/, 'invoice rows must open a dedicated invoice tab');
assert.match(app, /function openCustomerWorkspace\(customerId\)/, 'customer rows must open a dedicated customer tab');
assert.match(app, /function captureWorkspaceTabState\(tab\)/, 'active tab state must be captured before switching');
assert.match(app, /function restoreWorkspaceTabState\(tab\)/, 'tab state must be restored when switching back');
assert.match(app, /state\.posCart\s*=\s*cloneWorkspaceValue\(APP\.posCart\)/, 'each POS tab must keep its own cart');
assert.match(app, /state\.posState\s*=\s*cloneWorkspaceValue\(APP\.posState\)/, 'each POS tab must keep its own checkout fields');
assert.match(app, /state\.invQuery\s*=\s*APP\._invQuery/, 'invoice tabs must keep independent search text');
assert.match(app, /state\.custTab\s*=\s*APP\._custTab/, 'customer tabs must keep independent sub-sections');
assert.match(app, /panel\.id\s*=\s*'workspace-panel-'\s*\+\s*id/, 'each tab instance must have its own panel identity');
assert.match(app, /panel\.dataset\.tabId\s*=\s*id/, 'panel activation must use the unique tab identity');
assert.match(app, /delete APP\.workspaceTabStates\[tabId\]/, 'closing a tab must release its local draft state');

const sales = fs.readFileSync(path.join(root, 'modules-sales.js'), 'utf8');
const finance = fs.readFileSync(path.join(root, 'modules-finance.js'), 'utf8');
assert.match(sales, /window\.renderInvoiceWorkspace\s*=\s*function/, 'invoice record tab renderer must exist');
assert.match(sales, /openInvoiceWorkspace\('\$\{esc\(inv\.id\)\}'\)/, 'invoice list must expose its dedicated tab action');
assert.match(finance, /window\.renderCustomerWorkspace\s*=\s*function/, 'customer record tab renderer must exist');
assert.match(finance, /openCustomerWorkspace\('\$\{esc\(c\.id\)\}'\)/, 'customer list must expose its dedicated tab action');

console.log('Workspace multi-instance and record-tab checks passed.');
