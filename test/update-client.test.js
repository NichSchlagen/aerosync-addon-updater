'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { UpdateClient } = require('../lib/update-client');

const md5 = (text) => crypto.createHash('md5').update(text).digest('hex');

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aerosync-plan-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// Answers like a server with these products, whose packages all have these files.
function serve(t, products, files) {
  const answers = {
    '/api/v2/service/auth/consumers': { token: 'token' },
    '/api/v2/experimental/updates': products,
    '/files': files.map((file) => ({ ...file, _links: { 'xu:data': { href: '/data' } } }))
  };
  t.mock.method(globalThis, 'fetch', async (url) => {
    const { pathname } = new URL(url);
    return pathname === '/data' ? new Response('new') : Response.json(answers[pathname]);
  });
}

// Plans an update of a folder with these files against a server with these entries.
async function plan(t, onDisk, serverFiles) {
  const productDir = tempDir(t);
  for (const [name, text] of Object.entries(onDisk)) {
    fs.mkdirSync(path.dirname(path.join(productDir, name)), { recursive: true });
    fs.writeFileSync(path.join(productDir, name), text);
  }

  serve(t, [{
    id: '1', name: 'A320', snapshots: [{ type: 'release', number: 89, _links: { 'xu:files': { href: '/files' } } }]
  }], serverFiles);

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

// Installs 'new' as a.txt into each of these packages of one aircraft and rolls that back.
async function installAndRollBack(t, onDisk, packageDirs, installProfile = {}) {
  const productDir = tempDir(t);
  const write = (name, text) => {
    fs.mkdirSync(path.dirname(path.join(productDir, name)), { recursive: true });
    fs.writeFileSync(path.join(productDir, name), text);
  };
  const read = () => Object.fromEntries(fs.readdirSync(productDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .map((file) => [path.relative(productDir, file).replaceAll('\\', '/'), fs.readFileSync(file, 'utf8')]));
  Object.entries(onDisk).forEach(([name, text]) => write(name, text));

  const [root, ...subProducts] = packageDirs.map((dir, id) => ({
    id: String(id), name: `Package ${id}`, location: { path: dir },
    snapshots: [{ type: 'release', number: 2, _links: { 'xu:files': { href: '/files' } } }]
  }));
  serve(t, [{ ...root, subProducts }], [{ location: 'a.txt', state: 'UPDATE', size: 3, hash: md5('new') }]);

  const client = new UpdateClient({ tempDir: tempDir(t), snapshotDir: tempDir(t) });
  t.after(() => client.destroy());
  const profile = {
    id: 'p', name: 'A320', host: 'https://example.com', login: 'me', licenseKey: 'key', productDir, packageVersion: 1, ignoreList: []
  };
  const { planId } = await client.createUpdatePlan(profile, {});
  await client.installPlan({ ...profile, ...installProfile }, planId).catch((error) => {
    error.files = read();
    throw error;
  });
  const installed = read();
  await client.rollbackLatestSnapshot(profile);
  return { installed, rolledBack: read() };
}

test('a rollback brings back a package in a subfolder', async (t) => {
  const { installed, rolledBack } = await installAndRollBack(t, { 'plugins/extra/a.txt': 'old' }, ['plugins/extra']);
  assert.deepEqual(installed, { 'plugins/extra/a.txt': 'new' });
  assert.deepEqual(rolledBack, { 'plugins/extra/a.txt': 'old' });
});

test('a rollback tells two packages with the same file name apart', async (t) => {
  const onDisk = { 'a.txt': 'old', 'plugins/extra/a.txt': 'old extra' };
  const { installed, rolledBack } = await installAndRollBack(t, onDisk, ['', 'plugins/extra']);
  assert.deepEqual(installed, { 'a.txt': 'new', 'plugins/extra/a.txt': 'new' });
  assert.deepEqual(rolledBack, onDisk);
});

test('a rollback removes a new file in a subfolder and nothing else', async (t) => {
  const onDisk = { 'a.txt': 'mine' };
  const { installed, rolledBack } = await installAndRollBack(t, onDisk, ['plugins/extra']);
  assert.deepEqual(installed, { 'a.txt': 'mine', 'plugins/extra/a.txt': 'new' });
  assert.deepEqual(rolledBack, onDisk);
});

test('a plan for another folder is not installed', async (t) => {
  const onDisk = { 'a.txt': 'old' };
  await assert.rejects(installAndRollBack(t, onDisk, [''], { productDir: tempDir(t) }), (error) => {
    assert.match(error.message, /check updates again/i);
    assert.deepEqual(error.files, onDisk);
    return true;
  });
});

test('a plan says what is new in the packages it changes', async (t) => {
  const productDir = tempDir(t);
  fs.mkdirSync(path.join(productDir, 'plugins/cef'), { recursive: true });
  const product = (name, dir, texts) => ({
    id: name, name, location: { path: dir },
    snapshots: [{ type: 'release', number: 89, ...texts, _links: { 'xu:files': { href: '/files' } } }]
  });
  serve(t, [{
    ...product('A320', '', { shortDesc: ' 1.7.6\n', fullDesc: '1.7.6:\n* doors\n' }),
    subProducts: [product('CEF', 'plugins/cef', { shortDesc: '1.7.4-2694' })]
  }], [{ location: 'a.txt', state: 'UPDATE', size: 3, hash: md5('new') }]);

  const client = new UpdateClient({ tempDir: productDir, snapshotDir: productDir });
  t.after(() => client.destroy());
  const check = () => client.createUpdatePlan({
    id: 'p', name: 'A320', host: 'https://example.com', login: 'me', licenseKey: 'key', productDir, packageVersion: 88, ignoreList: []
  }, {});
  const aircraft = { name: 'A320', version: '1.7.6', notes: '1.7.6:\n* doors' };
  const cef = { name: 'CEF', version: '1.7.4-2694', notes: '' };

  const both = await check();
  assert.equal(both.summary.version, '1.7.6');
  assert.deepEqual(both.news, [aircraft, cef]);

  fs.writeFileSync(path.join(productDir, 'a.txt'), 'new');
  const one = await check();
  assert.equal(one.summary.version, '1.7.6');
  assert.deepEqual(one.news, [cef]);
});
