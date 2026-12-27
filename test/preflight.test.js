'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { findMissingSpace, isXPlaneRunning } = require('../lib/preflight');

const MB = 1024 * 1024;
const PLACES = { productDir: path.resolve('/sim/plane'), dataDir: path.resolve('/home/data'), tempDir: path.resolve('/home/temp') };
const at = (...parts) => path.join(PLACES.productDir, ...parts);
const update = (relativePath, realSize, more) => ({ type: 'update', relativePath, realSize: realSize * MB, compressedSize: 0, ...more });

// `free` has one entry for each volume, in MB. Everything below /home is on the second one, if there is one.
async function missing(plan, free, sizes = {}) {
  const places = await findMissingSpace({ ...PLACES, plan }, {
    sizeOf: async (file) => (sizes[file] || 0) * MB,
    volumeOf: async (dir) => {
      const id = free.length > 1 && dir !== PLACES.productDir ? 1 : 0;
      return { id, free: free[id] * MB };
    }
  });
  return places.map(({ bytes }) => bytes / MB);
}

test('the reserve stays free', async () => {
  const plan = { actions: [update('a', 100)] };
  assert.deepEqual(await missing(plan, [400]), []);
  assert.deepEqual(await missing(plan, [399]), [1]);
});

test('the backup counts on its own volume', async () => {
  const plan = { actions: [update('a', 310)] };
  const sizes = { [at('a')]: 300 };
  assert.deepEqual(await missing(plan, [210, 810], sizes), []);
  assert.deepEqual(await missing(plan, [209, 809], sizes), [1, 1]);
});

test('deleted files make room, their backup needs it', async () => {
  const plan = { actions: [{ type: 'delete', relativePath: 'old', realSize: 0 }, update('a', 50)] };
  assert.deepEqual(await missing(plan, [0, 300], { [at('old')]: 50 }), []);
  assert.deepEqual(await missing(plan, [0, 299], { [at('old')]: 50 }), [1]);
});

test('a file that is deleted and written again counts once', async () => {
  // A full reinstall does that: the main package deletes what belongs to a package in a subfolder.
  const targetPath = at('plugins', 'a');
  const plan = { actions: [{ type: 'delete', relativePath: 'plugins/a', targetPath, realSize: 0 }, update('a', 30, { targetPath })] };
  assert.deepEqual(await missing(plan, [210, 250], { [targetPath]: 20 }), []);
  assert.deepEqual(await missing(plan, [209, 249], { [targetPath]: 20 }), [1, 1]);
});

test('a file in a subfolder is measured there', async () => {
  const plan = { actions: [update('a', 10, { targetPath: at('plugins', 'a') })] };
  assert.deepEqual(await missing(plan, [0, 249], { [at('plugins', 'a')]: 40 }), [1]);
});

test('an iniBuilds plan that only deletes downloads nothing', async () => {
  const plan = { actions: [{ type: 'delete', relativePath: 'old', realSize: 0 }], inibuilds: { zipSize: 500 * MB, tempZipPath: '' } };
  assert.deepEqual(await missing(plan, [0, 210], { [at('old')]: 10 }), []);
});

test('an iniBuilds package counts as a whole', async () => {
  const plan = (inibuilds) => ({ actions: [update('a', 10)], inibuilds: { zipSize: 500 * MB, ...inibuilds } });
  assert.deepEqual(await missing(plan({ tempZipPath: '' }), [210, 699]), [1]);
  assert.deepEqual(await missing(plan({ tempZipPath: '/home/temp/a.zip' }), [210, 0]), []);
});

test('an expired plan is not a full disk', async () => {
  assert.deepEqual(await missing(undefined, [0]), []);
});

test('a failed query is reported', async () => {
  const disk = { sizeOf: async () => 0, volumeOf: async () => { throw new Error('no answer'); } };
  await assert.rejects(findMissingSpace({ ...PLACES, plan: { actions: [update('a', 1)] } }, disk), /no answer/);
});

test('the real disk', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aerosync-space-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const places = { productDir: path.join(dir, 'not', 'there'), dataDir: dir, tempDir: dir };

  assert.deepEqual(await findMissingSpace({ ...places, plan: { actions: [update('a', 1)] } }), []);
  const [first] = await findMissingSpace({ ...places, plan: { actions: [update('a', 2 ** 40)] } });
  assert.equal(first.place, process.platform === 'win32' ? path.parse(dir).root.slice(0, 2) : places.productDir);
});

for (const [output, expected] of [
  ['"X-Plane.exe","4242","Console","1","9.876.543 K"\r\n', true],
  ['INFORMATION: Es werden keine Aufgaben mit den angegebenen Kriterien ausgeführt.\r\n', false],
  ['systemd\nX-Plane-x86_64\nbash\n', true],
  ['wineserver\nX-Plane.exe\n', true],
  ['X-Plane 12 Installer\n', false],
  ['"X-Plane 12 Installer.exe","4242","Console","1","50.000 K"\r\n', false],
  ['', false]
]) {
  test(`X-Plane in ${JSON.stringify(output)}: ${expected}`, async () => {
    assert.equal(await isXPlaneRunning(async () => output), expected);
  });
}

test('no answer is not a no', async () => {
  assert.equal(await isXPlaneRunning(async () => { throw new Error('timeout'); }), null);
});

test('this system can be asked', async () => {
  assert.equal(typeof await isXPlaneRunning(), 'boolean');
});
