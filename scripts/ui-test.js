'use strict';

/*
 * Clicks through the real page with the real preload in a hidden window. The main process is
 * replaced by the answers below, so no server, no login and no files are involved.
 *
 * `npm run test:ui -- <text>` runs only the tests with that text in their name.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app, BrowserWindow, ipcMain } = require('electron');

const ROOT = path.join(__dirname, '..');
const PAGE = path.join(ROOT, 'src/index.html');
const TIMEOUT_MS = 5000;
setTimeout(() => {
  console.error('FAIL the page hangs');
  app.exit(1);
}, 120000).unref();

app.commandLine.appendSwitch('disable-dev-shm-usage');
app.commandLine.appendSwitch('disable-gpu');
// Windows keeps the files open until the process is gone, so the next run clears the folder.
const userData = path.join(os.tmpdir(), 'aerosync-ui-test');
fs.rmSync(userData, { recursive: true, force: true });
app.setPath('userData', userData);

const PROFILE = {
  host: 'https://update.x-plane.org', provider: 'xupdater', channel: 'release', packageVersion: 120,
  ignoreList: ['liveries/'], rememberAuth: true, login: 'me', licenseKey: 'key', password: '',
  inibuildsProductId: 0, inibuildsProductName: '', inibuildsActivationKey: ''
};
const PROFILES = [
  { ...PROFILE, id: 'one', name: 'First Aircraft', productDir: 'D:\\X-Plane 12\\Aircraft\\First' },
  { ...PROFILE, id: 'two', name: 'Second Aircraft', productDir: 'D:\\X-Plane 12\\Aircraft\\Second' },
  {
    ...PROFILE, id: 'ini', name: 'iniBuilds Aircraft', productDir: 'D:\\X-Plane 12', provider: 'inibuilds',
    host: 'https://manager.inibuilds.com', licenseKey: '', password: 'pw', inibuildsProductId: 7, inibuildsProductName: 'A300 XPlane'
  }
];
const ACTIONS = Array.from({ length: 700 }, (_, i) => ({
  type: i < 20 ? 'delete' : 'update',
  packageName: i % 3 ? 'Base' : 'Sounds',
  relativePath: `objects/part_${i % 9}/file_${String(i).padStart(3, '0')}.png`,
  compressedSize: i < 20 ? 0 : 1000 * i,
  realSize: i < 20 ? 0 : 1500 * i
}));

function plan(profile) {
  const isIniBuilds = profile.provider === 'inibuilds';
  return {
    planId: 'plan-1',
    summary: {
      snapshotType: isIniBuilds ? 'inibuilds' : 'release', snapshotNumber: 124, fileCount: 700, deleteCount: 20,
      downloadSize: 5e8, downloadSizeKnown: 5e8, downloadSizeEstimatedMax: 5e8, downloadSizeUnknownCount: 0, diskSize: 9e8,
      ...(isIniBuilds ? {} : { version: '1.7.6' })
    },
    ...(isIniBuilds ? {} : {
      news: [{ name: 'A320', version: '1.7.6', notes: '1.7.6:\n* <b>doors</b>' }, { name: 'CEF', version: '1.7.4-2694', notes: '' }]
    }),
    actions: ACTIONS,
    warnings: ['One optional package was not detected.'],
    optionalPackages: isIniBuilds ? [] : [
      { id: 'cabin', name: 'High-resolution cabin', detected: true, defaultAction: 'install', selectedAction: 'install' },
      { id: 'sounds', name: 'Extra sounds', detected: false, defaultAction: 'ignore', selectedAction: 'ignore' }
    ],
    inibuildsProducts: isIniBuilds ? [{ id: 7, name: 'A300 XPlane', activationKey: 'AAAA-BBBB' }] : []
  };
}

let win;
const ui = {
  calls: [],
  profiles: [],
  failures: new Map(),
  install: null,
  preflight: null,
  onCheck: null,

  run: (js) => win.webContents.executeJavaScript(js),
  async until(js) {
    const end = Date.now() + TIMEOUT_MS;
    while (!(await ui.run(js))) {
      assert.ok(Date.now() < end, `timed out waiting for ${js}`);
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  },
  async size(width, height) {
    win.webContents.enableDeviceEmulation({
      screenPosition: 'desktop', screenSize: { width, height }, viewSize: { width, height },
      viewPosition: { x: 0, y: 0 }, deviceScaleFactor: 1, scale: 1
    });
    await ui.until(`innerWidth === ${width} && innerHeight === ${height}`);
  },
  async send(channel, data) {
    win.webContents.send(channel, data);
    // The page draws at most once per frame, and the frame may still be busy with a long list.
    await ui.run('new Promise((resolve) => setTimeout(() => requestAnimationFrame(() => setTimeout(resolve)), 20))');
  },
  menu: (action) => ui.send('menu:action', { action }),
  progress: (data) => ui.send('updates:progress', data),
  called: (channel) => ui.calls.filter((call) => call.channel === channel),
  failNext: (channel, message) => ui.failures.set(channel, message),
  async selectProfile(change) {
    ui.profiles = [...ui.profiles, { ...PROFILE, id: 'added', ...change }];
    await ui.run("loadProfiles().then(() => document.querySelector('#profileList li:last-child button').click())");
  },
  async reload() {
    await win.loadFile(PAGE);
    await ui.size(1320, 880);
    await ui.until(`document.readyState === 'complete' && logBox.textContent !== ''`);
  },
  async check() {
    await ui.run('btnCheck.click()');
    await ui.until("document.body.dataset.phase === 'plan'");
  },
  async clickInstall() {
    await ui.run('btnInstall.click()');
    await ui.until("document.body.dataset.phase === 'installing'");
  },
  async startInstall() {
    await ui.check();
    await ui.clickInstall();
  },
  async finishInstall(result) {
    ui.install.resolve(result);
    await ui.until('!state.installRunning');
  }
};

const answers = {
  'profiles:list': () => ui.profiles,
  'profiles:save': (profile) => {
    const saved = { ...profile, id: profile.id || 'new' };
    const at = ui.profiles.findIndex((item) => item.id === saved.id);
    ui.profiles = at < 0 ? [...ui.profiles, saved] : ui.profiles.with(at, saved);
    return { profile: saved, allProfiles: ui.profiles };
  },
  'profiles:delete': (id) => (ui.profiles = ui.profiles.filter((item) => item.id !== id)),
  'i18n:list': () => ({ directory: '', languages: ['de', 'en'].map((code) => language(code).meta) }),
  'i18n:load': ({ code }) => ({ ...language(code).meta, messages: language(code).messages }),
  'app:get-version': () => '2.2.0',
  'app:update-check': () => ({ status: 'available', currentVersion: '2.2.0', latestVersion: '2.3.0', releaseUrl: 'https://example.com', releaseBodyHtml: '<h2>New</h2>' }),
  'updates:check': ({ profileId }) => (ui.onCheck ?? plan)(ui.profiles.find((item) => item.id === profileId)),
  'updates:preflight': () => ui.preflight,
  'updates:install': () => new Promise((resolve, reject) => {
    ui.install = { resolve, reject };
  }),
  'updates:rollback-info': () => ({ available: true }),
  'updates:rollback-last': () => ({ restored: 3, removed: 1, sourceSnapshotNumber: 118 })
};
const language = (code) => JSON.parse(fs.readFileSync(path.join(ROOT, `languages/${code}.json`), 'utf8'));

function answer(channel) {
  ipcMain.handle(channel, (_event, payload) => {
    ui.calls.push({ channel, payload });
    if (ui.failures.has(channel)) {
      const message = ui.failures.get(channel);
      ui.failures.delete(channel);
      throw new Error(message);
    }
    return answers[channel]?.(payload);
  });
}

const tests = [];
const test = (name, run) => tests.push({ name, run });

const DONE = { updated: 680, deleted: 20, total: 700, snapshotType: 'release', snapshotNumber: 124 };

test('the logo loads', async () => {
  assert.equal(await ui.run("document.querySelector('.word img').naturalWidth > 0"), true);
});

test('deleting a profile asks first', async () => {
  await ui.run('btnDeleteProfile.click()');
  assert.equal(await ui.run('dialogs.isOpen()'), true);
  await ui.run('askNo.click()');
  assert.equal(await ui.run('dialogs.isOpen()'), false);
  assert.equal(ui.called('profiles:delete').length, 0);

  await ui.run('btnDeleteProfile.click()');
  await ui.run('askYes.click()');
  await ui.until('state.profiles.length === 2');
  assert.deepEqual(ui.called('profiles:delete').map((call) => call.payload), ['one']);
});

test('the question closes when the installation ends', async () => {
  await ui.startInstall();
  await ui.menu('updates:cancel');
  assert.equal(await ui.run('dialogs.isOpen()'), true);
  await ui.finishInstall(DONE);
  assert.equal(await ui.run('dialogs.isOpen()'), false);
  assert.equal(ui.called('updates:cancel').length, 0);
});

test('Escape closes only the dialog', async () => {
  await ui.startInstall();
  await ui.menu('updates:cancel');
  await ui.menu('updates:cancel');
  assert.equal(await ui.run('dialogs.isOpen()'), false);

  await ui.menu('updates:cancel');
  // What the page handles does not reach the native menu.
  assert.equal(await ui.run(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`), false);
  assert.equal(await ui.run('dialogs.isOpen()'), false);
  assert.equal(ui.called('updates:cancel').length, 0);
});

test('a failed installation says why', async () => {
  await ui.startInstall();
  ui.install.reject(new Error('Disk is full'));
  await ui.until('dialogs.isOpen()');
  assert.match(await ui.run('askText.textContent'), /Disk is full/);
});

test('too little space stops the installation and keeps the plan', async () => {
  ui.preflight = { missingSpace: [{ place: 'D:', bytes: 2.1 * 1024 ** 3 }], xplaneRunning: true };
  await ui.check();
  await ui.run('btnInstall.focus(); btnInstall.click()');
  await ui.until('dialogs.isOpen()');
  assert.match(await ui.run('askText.textContent'), /2\.1 GB more is needed on D:/);
  await ui.run('askClose.click()');
  assert.equal(await ui.run('document.body.dataset.phase'), 'plan');
  assert.equal(await ui.run('document.activeElement.id'), 'btnInstall');
  assert.equal(ui.called('updates:install').length, 0);
  assert.match(await ui.run('logBox.textContent'), /2\.1 GB more is needed on D:/);
});

test('a second click does not start a second installation', async () => {
  await ui.check();
  await ui.run("btnInstall.click(); btnInstall.click(); void handleMenuAction('updates:install'); 0");
  await ui.until("document.body.dataset.phase === 'installing'");
  assert.deepEqual(['updates:preflight', 'updates:install'].map((channel) => ui.called(channel).length), [1, 1]);
});

test('a failed check before the installation does not stop it', async () => {
  ui.failNext('updates:preflight', 'no answer');
  await ui.startInstall();
  assert.match(await ui.run('logBox.textContent'), /free disk space/);
  assert.match(await ui.run('logBox.textContent'), /whether X-Plane is running/);
});

test('a running X-Plane is a question, not a stop', async () => {
  ui.preflight = { missingSpace: [], xplaneRunning: true };
  await ui.check();
  await ui.run('btnInstall.click()');
  await ui.until('dialogs.isOpen()');
  assert.equal(await ui.run('document.activeElement.id'), 'askNo');
  await ui.run('askNo.click()');
  assert.equal(await ui.run('document.body.dataset.phase'), 'plan');
  assert.equal(ui.called('updates:install').length, 0);

  await ui.run('btnInstall.click()');
  await ui.until('dialogs.isOpen()');
  await ui.run('askYes.click()');
  await ui.until("document.body.dataset.phase === 'installing'");
});

test('a plan that is gone is not installed', async () => {
  ui.preflight = { missingSpace: [], xplaneRunning: true };
  await ui.check();
  await ui.run('btnInstall.click()');
  await ui.until('dialogs.isOpen()');
  await ui.run('clearPlan(); askYes.click()');
  await ui.run('new Promise((resolve) => setTimeout(resolve, 50))');
  assert.equal(ui.called('updates:install').length, 0);
});

test('a rollback mentions a running X-Plane in its question', async () => {
  ui.preflight = { missingSpace: [], xplaneRunning: true };
  await ui.run('btnRollback.focus(); btnRollback.click()');
  await ui.until('dialogs.isOpen()');
  assert.match(await ui.run('askText.textContent'), /X-Plane is running/);
  await ui.run('askNo.click()');
  assert.equal(await ui.run('document.activeElement.id'), 'btnRollback');
  assert.equal(ui.called('updates:rollback-last').length, 0);
});

// 1064x620 is what the page gets of the smallest window, without its title and menu bar.
for (const [width, height] of [[1064, 620], [1080, 700], [1320, 880], [1920, 1080], [2560, 1440], [3440, 1440]]) {
  test(`fills ${width}x${height}`, async () => {
    await ui.size(width, height);
    await ui.selectProfile({ name: 'A very long aircraft name with every option 1000 XWB', productDir: `D:\\${'folder\\'.repeat(20)}` });

    const look = async (when) => {
      for (const tab of ['update', 'settings', 'log']) {
        await ui.run(`showTab('${tab}'); document.getAnimations().forEach((item) => item.finish())`);
        const seen = await ui.run(`(() => {
          const box = (css) => document.querySelector(css).getBoundingClientRect();
          const say = document.querySelector('.say');
          const rows = document.querySelector('.scroll');
          return {
            right: box('.work').right,
            bottom: box('.body').bottom,
            sideways: document.documentElement.scrollWidth,
            isNameCut: say.scrollHeight > say.clientHeight,
            areButtonsInside: box('.say .acts').bottom <= box('.band').bottom,
            isListTooLow: rows.checkVisibility() && rows.clientHeight < 100
          };
        })()`);
        assert.deepEqual(seen, {
          right: width, bottom: height, sideways: width, isNameCut: false, areButtonsInside: true, isListTooLow: false
        }, `${tab} ${when}`);
      }
    };
    await look('before a check');
    await ui.check();
    await look('with a plan');
  });
}

test('wide windows show the log and two settings columns', async () => {
  await ui.size(3440, 1440);
  await ui.run("showTab('settings')");
  assert.equal(await ui.run('logBox.checkVisibility()'), true);
  assert.equal(await ui.run("new Set([...document.querySelectorAll('.groups > section')].map((item) => item.getBoundingClientRect().left)).size"), 2);
  await ui.size(1320, 880);
  assert.equal(await ui.run('logBox.checkVisibility()'), false);
});

test('the log ends with all of its last line', async () => {
  await ui.size(1920, 1080);
  await ui.startInstall();
  const gap = () => ui.run("logBox.lastElementChild.getBoundingClientRect().bottom - document.querySelector('.log').getBoundingClientRect().bottom");
  for (const lines of [1, 30, 1, 5]) {
    await ui.run(`for (let i = 0; i < ${lines}; i++) log('objects/a_long_name_that_needs_several_lines.png '.repeat(i % 5 + 1)); 0`);
    await ui.run('new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)))');
    assert.ok(await gap() <= 0, `${await gap()} px are cut off after ${lines} more`);
  }
});

test('profiles stay locked while a check runs', async () => {
  await ui.run("profileName.value = 'changed'; btnCheck.click()");
  await ui.until("selectedProfileName.textContent === 'changed'");
  assert.equal(await ui.run("state.checkRunning && [...document.querySelectorAll('#profileList button')].some((item) => !item.disabled)"), false);
});

test('without a profile the settings are open', async () => {
  ui.profiles = [];
  await ui.reload();
  assert.equal(await ui.run('profileName.checkVisibility()'), true);
});

test('the theme follows the choice', async () => {
  const before = await ui.run('theme.current()');
  await ui.run('btnTheme.click()');
  const after = await ui.run('theme.current()');
  assert.notEqual(after, before);
  assert.equal(await ui.run("localStorage.getItem('aerosync.theme')"), after);
  await ui.reload();
  assert.equal(await ui.run('document.documentElement.dataset.theme'), after);
});

test('unsaved settings are not lost silently', async () => {
  const second = "document.querySelectorAll('#profileList button')[1].click()";
  const type = "profileName.value = 'changed'; profileName.dispatchEvent(new Event('input', { bubbles: true }))";
  assert.equal(await ui.run('btnSaveProfile.textContent'), 'Saved');
  await ui.run(type);
  assert.equal(await ui.run('btnSaveProfile.textContent'), 'Save');

  await ui.run(second);
  assert.equal(await ui.run('dialogs.isOpen()'), true);
  await ui.run('askNo.click()');
  assert.equal(await ui.run('profileName.value'), 'changed');

  await ui.run(second);
  await ui.run('askYes.click()');
  await ui.until("profileName.value === 'Second Aircraft'");
});

test('another folder needs another check', async () => {
  await ui.check();
  await ui.run("profileName.value = 'New name'; btnSaveProfile.click()");
  await ui.until("selectedProfileName.textContent === 'New name'");
  assert.equal(await ui.run('document.body.dataset.phase'), 'plan');
  await ui.run("productDir.value = 'D:\\\\Elsewhere'; btnSaveProfile.click()");
  await ui.until("selectedProfileDir.textContent === 'D:\\\\Elsewhere'");
  assert.equal(await ui.run('document.body.dataset.phase'), 'idle');
});

test('a check and an installation leave no unsaved settings', async () => {
  await ui.startInstall();
  await ui.finishInstall(DONE);
  assert.equal(await ui.run('packageVersion.value'), '124');
  assert.equal(await ui.run('isFormDirty()'), false);
  await ui.run("document.querySelectorAll('#profileList button')[2].click()");
  await ui.until("profileName.value === 'iniBuilds Aircraft'");
  await ui.check();
  assert.equal(await ui.run('isFormDirty()'), false);
});

const pick = (at) => ui.run(`document.querySelectorAll('#profileList button')[${at}].click()`);

test('one main button per phase', async () => {
  const buttons = () => ui.run("[...runButtons.children].filter((item) => item.checkVisibility()).map((item) => item.id + (item.matches('.main') ? '!' : '')).join(' ')");
  assert.equal(await buttons(), 'btnCheck! btnRollback');
  await ui.run('btnCheck.focus()');
  await ui.check();
  assert.equal(await buttons(), 'btnInstall! btnCheck');
  assert.equal(await ui.run('document.activeElement.id'), 'btnInstall');
  await ui.clickInstall();
  assert.equal(await ui.run('document.activeElement.id'), 'btnPause');
  assert.equal(await buttons(), 'btnPause! btnCancel');
  await ui.run('btnPause.click()');
  await ui.until("document.body.dataset.phase === 'paused'");
  assert.equal(await buttons(), 'btnPause! btnCancel');
  await ui.finishInstall(DONE);
  assert.equal(await ui.run('document.body.dataset.phase'), 'done');
  assert.match(await ui.run('runDetail.textContent'), /680/);
  assert.equal(await buttons(), 'btnCheck! btnRollback');
});

const rail = () => ui.run("[...document.querySelectorAll('#profileList span')].map((item) => item.textContent)");
const phase = () => ui.run('document.body.dataset.phase');
const checked = () => ui.called('updates:check').map((call) => call.payload.profileId);
async function checkAll() {
  await ui.run('btnCheckAll.click()');
  await ui.until('state.checkAll === null');
}

test('checking all shows where an update waits', async () => {
  ui.onCheck = (profile) => (profile.id === 'two' ? { ...plan(profile), actions: [] } : { ...plan(profile), planId: `plan-${profile.id}` });
  assert.deepEqual(await rail(), ['X-Updater', 'X-Updater', 'iniBuilds']);
  await checkAll();
  assert.deepEqual(await rail(), ['Update ready, 477 MB', 'Up to date', 'iniBuilds, not checked']);
  assert.deepEqual(checked(), ['one', 'two']);
  assert.equal(await phase(), 'plan');

  await pick(1);
  assert.equal(await phase(), 'current');
  await pick(0);
  assert.equal(await phase(), 'plan');
  assert.equal(checked().length, 2);
  await ui.clickInstall();
  assert.equal(ui.called('updates:install')[0].payload.planId, 'plan-one');
  await ui.finishInstall(DONE);
  assert.equal((await rail())[0], 'Up to date');

  await ui.run('btnRollback.click()');
  await ui.until('dialogs.isOpen()');
  await ui.run('askYes.click()');
  await ui.until("packageVersion.value === '118'");
  assert.equal((await rail())[0], 'X-Updater');
});

test('one failed check does not stop the others', async () => {
  ui.profiles.push({ ...PROFILE, id: 'bare', name: 'No login', productDir: 'D:\\Bare', rememberAuth: false, login: '', licenseKey: '' });
  await ui.reload();
  ui.failNext('updates:check', 'Server says no');
  await checkAll();
  assert.deepEqual(await rail(), ['Check failed', 'Update ready, 477 MB', 'iniBuilds, not checked', 'Credentials missing']);
  assert.equal(await ui.run('dialogs.isOpen()'), false);
  assert.match(await ui.run('logBox.textContent'), /First Aircraft: .*Server says no/);
});

test('credentials in the form count for the selected aircraft', async () => {
  await ui.selectProfile({ name: 'No login', rememberAuth: false, login: '', licenseKey: '' });
  await ui.run("login.value = 'me'; licenseKey.value = 'typed'; 0");
  await checkAll();
  const call = ui.called('updates:check').find(({ payload }) => payload.profileId === 'added');
  assert.equal(call.payload.credentials.licenseKey, 'typed');
  assert.equal(ui.called('updates:check')[0].payload.credentials, undefined);
});

// Checks that wait until the test answers them.
function holdChecks() {
  const held = {};
  ui.onCheck = (profile) => new Promise((resolve) => {
    held.answer = () => resolve(plan(profile));
  });
  return held;
}

test('everything is locked while all are checked, and it can be stopped', async () => {
  const held = holdChecks();
  await ui.run('btnCheckAll.focus(); btnCheckAll.click()');
  await ui.until("btnCheckAll.textContent === 'Stop (1 of 2)'");
  await ui.until("document.body.dataset.phase === 'checking'");
  assert.equal((await rail())[0], 'Checking …');
  assert.equal(await ui.run("[...document.querySelectorAll('#profileList button'), btnCheck, btnNewProfile].every((item) => item.disabled)"), true);
  await ui.menu('updates:check');
  const menu = ui.called('menu:update-state').at(-1).payload;
  assert.deepEqual([menu.checkRunning, menu.checkAllRunning, menu.canCheckAll], [true, true, true]);

  await ui.menu('updates:check-all');
  assert.equal(await ui.run('btnCheckAll.textContent'), 'Stopping …');
  held.answer();
  await ui.until('state.checkAll === null');
  assert.deepEqual(checked(), ['one']);
  assert.deepEqual(await rail(), ['Update ready, 477 MB', 'X-Updater', 'iniBuilds, not checked']);
  assert.equal(await ui.run('document.activeElement.id'), 'btnCheckAll');
  assert.equal(await ui.run('btnCheckAll.textContent'), 'Check all');
});

test('nothing is installed before the last aircraft is checked', async () => {
  const held = holdChecks();
  await ui.run('btnCheckAll.click()');
  await ui.until("btnCheckAll.textContent === 'Stop (1 of 2)'");
  held.answer();
  await ui.until("btnCheckAll.textContent === 'Stop (2 of 2)' && document.body.dataset.phase === 'plan'");
  assert.equal(await ui.run('btnInstall.disabled'), true);
  await ui.menu('updates:install');
  assert.equal(ui.called('updates:preflight').length, 0);

  await ui.run('btnCheckAll.click()');
  held.answer();
  await ui.until('state.checkAll === null');
  assert.deepEqual((await rail()).slice(0, 2), ['Update ready, 477 MB', 'Update ready, 477 MB']);
  assert.equal(await ui.run('btnInstall.disabled'), false);
});

test('the results follow the language', async () => {
  await checkAll();
  await ui.run("languageSelect.value = 'de'; languageSelect.dispatchEvent(new Event('change'))");
  await ui.until("btnNewProfile.textContent === 'Neues Profil'");
  await ui.until("btnCheckAll.textContent === 'Alle prüfen'");
  assert.deepEqual((await rail()).slice(1), ['Update bereit, 477 MB', 'iniBuilds, nicht geprüft']);
});

test('the plan says what is new', async () => {
  await checkAll();
  await pick(1);
  assert.equal(await ui.run('sumVersion.textContent'), '1.7.6');
  await ui.run('btnNews.focus(); btnNews.click()');
  assert.equal(await ui.run('newsModal.open'), true);
  assert.equal(await ui.run('document.activeElement.id'), 'newsContent');
  const text = await ui.run('newsContent.innerText');
  assert.match(text, /A320\s+1\.7\.6\s+1\.7\.6:\n\* <b>doors<\/b>/);
  assert.match(text, /CEF\s+1\.7\.4-2694/);
  await ui.run('btnCloseNews.click()');
  assert.equal(await ui.run('newsModal.open'), false);
  assert.equal(await ui.run('document.activeElement.id'), 'btnNews');
});

test('without a version or a text nothing is offered', async () => {
  const shown = () => ui.run('[sumVersionCard, btnNews].map((item) => item.checkVisibility())');
  await ui.check();
  assert.deepEqual(await shown(), [true, true]);
  ui.onCheck = (profile) => {
    const result = plan(profile);
    return { ...result, summary: { ...result.summary, version: '' }, news: [{ name: 'CEF', version: '1.7.4', notes: '' }] };
  };
  await ui.check();
  await ui.until('!sumVersionCard.checkVisibility()');
  assert.deepEqual(await shown(), [false, false]);
  ui.onCheck = null;
  await pick(2);
  await ui.check();
  assert.deepEqual(await shown(), [false, false]);
});

test('Escape closes the text and not the installation', async () => {
  await ui.startInstall();
  await ui.run('btnNews.click()');
  // What the page handles does not reach the native menu.
  assert.equal(await ui.run("newsContent.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))"), false);
  assert.deepEqual(await ui.run('[newsModal.open, dialogs.isOpen(), state.installRunning]'), [false, false, true]);
});

test('a plan the engine has dropped is not offered', async () => {
  await checkAll();
  await pick(1);
  await ui.run("state.checks.get('one').at -= 26 * 60 * 1000; 0");
  await pick(0);
  assert.equal(await phase(), 'idle');
  assert.equal((await rail())[0], 'Update ready, 477 MB');
});

test('a reinstall plan does not come back', async () => {
  await checkAll();
  await ui.run('btnDropPlan.click(); optFresh.click()');
  await ui.check();
  assert.equal((await rail())[0], 'X-Updater');
  await pick(1);
  await pick(0);
  assert.equal(await phase(), 'idle');
});

test('changed settings and a cancelled installation clear the result', async () => {
  await checkAll();
  await ui.run("channel.value = 'beta'; btnSaveProfile.click()");
  await ui.until("state.profiles[0].channel === 'beta'");
  assert.equal((await rail())[0], 'X-Updater');
  await pick(1);
  await ui.clickInstall();
  await ui.finishInstall({ cancelled: true });
  assert.equal((await rail())[1], 'X-Updater');
});

test('without a profile there is nothing to check', async () => {
  ui.profiles = [];
  await ui.reload();
  assert.equal(await ui.run('btnCheckAll.disabled'), true);
});

test('modes reach the engine and reset with the profile', async () => {
  await ui.run('optFresh.click()');
  await ui.check();
  const { options } = ui.called('updates:check').at(-1).payload;
  assert.deepEqual([options.fresh, options.repair], [true, false]);
  await pick(1);
  assert.equal(await ui.run('optNew.checked'), true);
  assert.equal(await ui.run('document.body.dataset.phase'), 'idle');
});

test('a finished reinstall is not repeated by accident', async () => {
  await ui.run('optFresh.click()');
  await ui.startInstall();
  await ui.finishInstall(DONE);
  assert.equal(await ui.run('optNew.checked'), true);
});

test('the list stays capped and marks finished files', async () => {
  await ui.check();
  await ui.run("planPageSize.value = '600'; planPageSize.dispatchEvent(new Event('change'))");
  assert.equal(await ui.run('actionsTableBody.rows.length'), 600);
  await ui.clickInstall();
  await ui.progress({ index: 4, total: 700, type: 'update', path: 'a', message: 'UPDATE a' });
  assert.equal(await ui.run("actionsTableBody.querySelectorAll('.ok').length"), 3);
});

test('search and filter', async () => {
  await ui.check();
  await ui.run("document.querySelector('[data-action=delete]').click()");
  assert.equal(await ui.run('actionsTableBody.rows.length'), 20);
  await ui.run("planSearch.value = 'file_007'; planSearch.dispatchEvent(new Event('input'))");
  assert.equal(await ui.run('actionsTableBody.rows.length'), 1);
  await ui.run("planSearch.value = 'nothing'; planSearch.dispatchEvent(new Event('input'))");
  assert.match(await ui.run('actionsTableBody.textContent'), /No file matches/);
});

test('an optional package starts a new check', async () => {
  await ui.check();
  await ui.run("optionalPackagesList.querySelectorAll('input')[1].click()");
  await ui.until("document.body.dataset.phase === 'plan'");
  assert.deepEqual(ui.called('updates:check').at(-1).payload.options.optionalPackages, { cabin: 'install', sounds: 'install' });
});

test('a failed check can be repeated', async () => {
  ui.failNext('updates:check', 'Server says no');
  await ui.run('btnCheck.click()');
  await ui.until("document.body.dataset.phase === 'failed'");
  assert.match(await ui.run("document.querySelector('dialog[open]').textContent"), /Server says no/);
  await ui.run('dialogs.close()');
  await ui.check();
});

test('a changed iniBuilds sign-in points to iniManager', async () => {
  await pick(2);
  ui.failNext('updates:check', 'iniBuilds authentication failed (direct-auth: HTTP 404 (<!DOCTYPE html>)).');
  await ui.run('btnCheck.click()');
  await ui.until('dialogs.isOpen()');
  assert.match(await ui.run('askText.textContent'), /iniManager/);
  assert.doesNotMatch(await ui.run('askText.textContent'), /DOCTYPE/);
  assert.match(await ui.run('logBox.textContent'), /HTTP 404/);
});

test('a cancelled installation says what stays', async () => {
  await ui.startInstall();
  await ui.finishInstall({ cancelled: true });
  assert.equal(await ui.run('document.body.dataset.phase'), 'cancelled');
  assert.match(await ui.run('runDetail.textContent'), /Installed files stay/);
});

test('a rollback is confirmed and reported', async () => {
  await ui.run('btnRollback.click()');
  await ui.until('dialogs.isOpen()');
  assert.doesNotMatch(await ui.run('askText.textContent'), /X-Plane/);
  await ui.run('askYes.click()');
  await ui.until("packageVersion.value === '118'");
  assert.equal(ui.called('updates:rollback-last').length, 1);
  assert.match(await ui.run('runDetail.textContent'), /rolled back/);
});

test('iniBuilds hides snapshot and optional packages', async () => {
  await pick(2);
  await ui.check();
  assert.deepEqual(await ui.run("showTab('settings'); [sumSnapshotCard, optionalPackagesPanel, fieldChannelWrap].map((item) => !item.hidden)"), [false, false, false]);
});

test('the stage follows the phase', async () => {
  await ui.run('window.seen = []; stage.set = (next) => seen.push(next); 0');
  await ui.check();
  assert.equal(await ui.run("seen.some((item) => item.mode === 'check')"), true);
  await ui.clickInstall();
  await ui.progress({ index: 351, total: 700, type: 'update', path: 'a', message: 'UPDATE a' });
  assert.deepEqual(await ui.run('(({ mode, progress }) => ({ mode, progress }))(seen.at(-1))'), { mode: 'install', progress: 0.5 });
});

test('works without WebGL2', async () => {
  const { debugger: cdp } = win.webContents;
  cdp.attach();
  await cdp.sendCommand('Page.enable');
  await cdp.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: 'HTMLCanvasElement.prototype.getContext = () => null' });
  await ui.reload();
  cdp.detach();
  assert.equal(await ui.run("document.createElement('canvas').getContext('2d')"), null);
  await ui.check();
});

test('survives a lost graphics context', async () => {
  await ui.run("document.getElementById('stage').dispatchEvent(new Event('webglcontextlost'))");
  await ui.check();
});

app.whenReady().then(async () => {
  fs.readFileSync(path.join(ROOT, 'preload.js'), 'utf8')
    .matchAll(/invoke\('([^']+)'/g)
    .forEach(([, channel]) => answer(channel));

  win = new BrowserWindow({
    show: false,
    webPreferences: {
      preload: path.join(ROOT, 'preload.js'), contextIsolation: true, nodeIntegration: false,
      backgroundThrottling: false, disableDialogs: true
    }
  });
  const errors = [];
  win.webContents.on('console-message', (event) => {
    if (event.level === 'error') {
      errors.push(event.message);
    }
  });

  const wanted = tests.filter(({ name }) => name.includes(process.argv.slice(2).filter((arg) => !arg.startsWith('-') && !arg.endsWith('.js')).join(' ')));
  let failed = 0;
  for (const { name, run } of wanted) {
    Object.assign(ui, { calls: [], failures: new Map(), install: null, preflight: { missingSpace: [], xplaneRunning: false }, onCheck: null, profiles: PROFILES.map((item) => ({ ...item })) });
    errors.length = 0;
    try {
      await win.webContents.session.clearStorageData();
      await ui.reload();
      await run();
      assert.deepEqual(errors, [], 'errors in the page');
      console.log(`ok   ${name}`);
    } catch (error) {
      failed += 1;
      console.error(`FAIL ${name}\n${error.stack}\n${errors.join('\n')}`);
    }
  }

  win.destroy();
  if (failed === 0) {
    console.log(`UI_OK ${wanted.length}`);
  }
  app.exit(failed === 0 && wanted.length > 0 ? 0 : 1);
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
