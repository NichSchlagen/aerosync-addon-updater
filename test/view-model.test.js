'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('../src/view-model');

test('stage size', () => {
  assert.equal(vm.stageSize('update', 'idle'), 'tall');
  assert.equal(vm.stageSize('update', 'plan'), 'small');
  assert.equal(vm.stageSize('settings', 'idle'), 'small');
});
