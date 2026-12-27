'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('../src/view-model');

test('stage size', () => {
  assert.equal(vm.stageSize('update', 'idle'), 'tall');
  assert.equal(vm.stageSize('update', 'plan'), 'small');
  assert.equal(vm.stageSize('settings', 'idle'), 'small');
});

const base = {
  hasProfile: true, checkRunning: false, installRunning: false, installPaused: false,
  rollbackRunning: false, actionCount: 0, outcome: ''
};
const phase = (change) => vm.bandPhase({ ...base, ...change });

test('phase', () => {
  assert.equal(phase({}), 'idle');
  assert.equal(phase({ hasProfile: false }), 'new');
  assert.equal(phase({ hasProfile: false, outcome: 'failed' }), 'failed');
  assert.equal(phase({ checkRunning: true, actionCount: 5 }), 'checking');
  assert.equal(phase({ actionCount: 5 }), 'plan');
  assert.equal(phase({ installRunning: true, actionCount: 5 }), 'installing');
  assert.equal(phase({ installRunning: true, installPaused: true }), 'paused');
  assert.equal(phase({ rollbackRunning: true }), 'rolling');
  assert.equal(phase({ outcome: 'failed', actionCount: 5 }), 'failed');
  for (const outcome of ['current', 'done', 'cancelled']) {
    assert.equal(phase({ outcome }), outcome);
  }
});

test('buttons', () => {
  assert.deepEqual(vm.bandButtons('plan', true), { main: 'btnInstall', also: ['btnCheck'], disabled: false });
  assert.deepEqual(vm.bandButtons('paused', true), { main: 'btnPause', also: ['btnCancel'], disabled: false });
  assert.deepEqual(vm.bandButtons('checking', true), { main: 'btnCheck', also: [], disabled: true });
  assert.deepEqual(vm.bandButtons('idle', true).also, ['btnRollback']);
  assert.deepEqual(vm.bandButtons('idle', false).also, []);
});

test('progress never runs backwards', () => {
  assert.equal(vm.overallProgress({ index: 1, total: 4, message: 'DELETE a' }, false), 0);
  assert.equal(vm.overallProgress({ index: 3, total: 4, message: 'UPDATE a' }, false), 0.5);
  assert.equal(vm.overallProgress({ index: 0, total: 0 }, false), 0);
  const steps = [
    { index: 0, total: 2, message: 'DOWNLOAD iniBuilds package' },
    { index: 0, total: 2, message: 'DOWNLOAD iniBuilds package', bytesDownloaded: 50, bytesTotal: 100 },
    { index: 0, total: 2, message: 'VERIFY iniBuilds package' },
    { index: 1, total: 2, message: 'DELETE a' },
    { index: 2, total: 2, message: 'EXTRACT b' }
  ].map((step) => vm.overallProgress(step, true));
  assert.deepEqual(steps, [0, 0.25, 0.5, 0.5, 0.75]);
});

test('only a missing sign-in address counts as gone', () => {
  const failed = (reason) => vm.isIniBuildsLoginGone(`Error invoking remote method 'updates:check': Error: iniBuilds authentication failed (${reason}).`);
  assert.equal(failed('direct-auth: HTTP 404 (<!DOCTYPE html><pre>Cannot POST /api/v4/login</pre>)'), true);
  assert.equal(failed('direct-auth: HTTP 401 (Unauthorized)'), false);
  assert.equal(failed('direct-auth: HTTP 502 (<html>Bad gateway</html>)'), false);
  assert.equal(vm.isIniBuildsLoginGone('Download failed (HTTP 404).'), false);
});

test('small helpers', () => {
  assert.equal(vm.doneCount({ index: 0 }), 0);
  assert.equal(vm.doneCount({ index: 3 }), 2);
  assert.equal(vm.planeType('abc'), vm.planeType('abc'));
  assert.ok([0, 1, 2, 3].includes(vm.planeType('')));
  assert.deepEqual(vm.splitPath('objects/a/b.png'), ['objects/a/', 'b.png']);
  assert.deepEqual(vm.splitPath('b.png'), ['', 'b.png']);
});

test('which profiles can be checked with all the others', () => {
  const stored = { provider: 'xupdater', login: 'me', licenseKey: 'key' };
  const empty = { provider: 'xupdater', login: '', licenseKey: '' };
  assert.equal(vm.whyUnchecked(stored, {}), '');
  assert.equal(vm.whyUnchecked({ ...stored, licenseKey: '' }, {}), 'login');
  assert.equal(vm.whyUnchecked(empty, {}), 'login');
  assert.equal(vm.whyUnchecked(empty, { login: 'me', licenseKey: 'key' }), '');
  assert.equal(vm.whyUnchecked({ ...stored, provider: 'inibuilds' }, {}), 'skipped');
});
