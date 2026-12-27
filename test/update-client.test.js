'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { UpdateClient } = require('../lib/update-client');

const md5 = (text) => crypto.createHash('md5').update(text).digest('hex');

// Plans an update of a folder with these files against a server with these entries.
async function plan(t, onDisk, serverFiles) {
  const productDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aerosync-plan-'));
  t.after(() => fs.rmSync(productDir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(onDisk)) {
    fs.mkdirSync(path.dirname(path.join(productDir, name)), { recursive: true });
    fs.writeFileSync(path.join(productDir, name), text);
  }

  const answers = {
    '/api/v2/service/auth/consumers': { token: 'token' },
    '/api/v2/experimental/updates': [{
      id: '1', name: 'A320', snapshots: [{ type: 'release', number: 89, _links: { 'xu:files': { href: '/files' } } }]
    }],
    '/files': serverFiles.map((file) => ({ ...file, _links: { 'xu:data': { href: '/data' } } }))
  };
  t.mock.method(globalThis, 'fetch', async (url) => Response.json(answers[new URL(url).pathname]));

  const client = new UpdateClient({ tempDir: productDir, snapshotDir: productDir });
  t.after(() => client.destroy());
  const { actions } = await client.createUpdatePlan({
    id: 'p', name: 'A320', host: 'https://example.com', login: 'me', licenseKey: 'key', productDir, packageVersion: 89, ignoreList: []
  }, {});
  return actions.map((action) => `${action.type} ${action.relativePath}`);
}

test('a file that only changed its case is not deleted', async (t) => {
  const server = [
    { location: 'objects/Wing.obj', state: 'DELETE' },
    { location: 'objects/wing.obj', state: 'ADD', hash: md5('new') },
    { location: 'objects/old.obj', state: 'DELETE' }
  ];
  assert.deepEqual(await plan(t, { 'objects/wing.obj': 'new', 'objects/old.obj': 'old' }, server), ['delete objects/old.obj']);
});

test('two files that differ in case are still two files where the disk says so', async (t) => {
  const server = [{ location: 'Wing.obj', state: 'DELETE' }, { location: 'wing.obj', state: 'ADD', hash: md5('new') }];
  const actions = await plan(t, { 'Wing.obj': 'old', 'wing.obj': 'new' }, server);
  const isOneFile = fs.existsSync(__filename.toUpperCase());
  assert.deepEqual(actions, isOneFile ? [] : ['delete Wing.obj']);
});
