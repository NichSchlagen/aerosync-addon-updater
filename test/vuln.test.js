'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { electronAdvisories } = require('../scripts/vuln');

test('only advisories of Electron itself count, from moderate up', () => {
  const via = [
    { name: 'electron', severity: 'high' },
    { name: 'electron', severity: 'low' },
    'extract-zip'
  ];
  const report = { vulnerabilities: { electron: { via }, tar: { via: [{ name: 'tar', severity: 'high' }] } } };
  assert.deepEqual(electronAdvisories(report), [via[0]]);
  assert.deepEqual(electronAdvisories({ vulnerabilities: {} }), []);
});

test('a failed audit is not a clean one', () => {
  assert.throws(() => electronAdvisories({ error: { code: 'ENOTFOUND' } }), /no result/);
});
