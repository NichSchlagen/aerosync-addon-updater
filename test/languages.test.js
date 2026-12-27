'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const keysIn = (code) => Object.keys(JSON.parse(read(`languages/${code}.json`)).messages);

test('both languages have the same keys', () => {
  assert.deepEqual(keysIn('de').sort(), keysIn('en').sort());
});

test('every key used in the page exists', () => {
  const scripts = fs.readdirSync(path.join(ROOT, 'src')).filter((file) => file.endsWith('.js'));
  const used = [
    ...scripts.flatMap((file) => [...read(`src/${file}`).matchAll(/\bt\(\s*'([^']+)'/g)]),
    ...read('src/index.html').matchAll(/data-i18n[\w-]*="([^"]+)"/g)
  ].map((match) => match[1]);

  assert.ok(used.length > 0);
  const known = new Set(keysIn('en'));
  assert.deepEqual([...new Set(used)].filter((key) => !known.has(key)), []);
});
