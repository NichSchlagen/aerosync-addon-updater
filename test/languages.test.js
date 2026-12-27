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
  const known = new Set(keysIn('en'));
  // Keys also travel through helpers and tables, so every string that looks like one counts.
  const groups = [...new Set([...known].map((key) => key.split('.')[0]))].join('|');
  const scripts = fs.readdirSync(path.join(ROOT, 'src')).filter((file) => file.endsWith('.js'));
  const used = [
    ...scripts.flatMap((file) => [...read(`src/${file}`).matchAll(new RegExp(`'((?:${groups})\\.[\\w.]+)'`, 'g'))]),
    ...read('src/index.html').matchAll(/data-i18n[\w-]*="([^"]+)"/g)
  ].map((match) => match[1]);

  assert.ok(used.length > 0);
  assert.deepEqual([...new Set(used)].filter((key) => !known.has(key)), []);
});
