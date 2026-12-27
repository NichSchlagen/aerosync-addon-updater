const DEFAULT_HOST = 'https://update.x-plane.org';
const INIBUILDS_DEFAULT_HOST = 'https://manager.inibuilds.com';
const PROVIDER_DEFAULT_HOSTS = Object.freeze({
  xupdater: DEFAULT_HOST,
  inibuilds: INIBUILDS_DEFAULT_HOST
});
const LANGUAGE_STORAGE_KEY = 'aerosync.language';
// The engines drop a plan after 30 minutes. The rest is time to read it.
const CHECK_MAX_AGE_MS = 25 * 60 * 1000;
const ACTION_TABLE_MAX_ROWS = 600;
const ACTION_TABLE_PAGE_SIZES = [50, 100, 200, 300, 600];
const UPDATE_PROVIDERS = new Set(['xupdater', 'inibuilds']);

const MENU_ACTIONS = Object.freeze({
  PROFILE_NEW: 'profile:new',
  PROFILE_SAVE: 'profile:save',
  PROFILE_DELETE: 'profile:delete',
  PROFILE_IMPORT: 'profile:import',
  PROFILE_EXPORT: 'profile:export',
  PROFILE_OPEN_DIR: 'profile:open-dir',
  UPDATES_CHECK: 'updates:check',
  UPDATES_CHECK_ALL: 'updates:check-all',
  UPDATES_INSTALL: 'updates:install',
  UPDATES_PAUSE_RESUME: 'updates:pause-resume',
  UPDATES_CANCEL: 'updates:cancel',
  APP_EXPORT_DIAGNOSTICS: 'app:export-diagnostics',
  APP_CHECK_UPDATE: 'app:check-update',
  LOG_CLEAR: 'log:clear'
});

let lastMenuStateSnapshot = '';
let lastProviderHostMismatchKey = '';

const state = {
  profiles: [],
  selectedProfileId: null,
  currentPlan: null,
  // The last result of each profile, by its id: { status, result, at }.
  checks: new Map(),
  // While all are checked: { index, total, isStopping }.
  checkAll: null,
  inibuildsProducts: [],
  optionalPackageSelection: {},
  actionTable: {
    query: '',
    action: 'all',
    page: 1,
    pageSize: 100
  },
  checkRunning: false,
  installRunning: false,
  rollbackRunning: false,
  preflightRunning: false,
  rollbackAvailable: false,
  installPaused: false,
  appUpdateRunning: false,
  // How the last action ended: '', 'current', 'done', 'cancelled' or 'failed'.
  outcome: '',
  // One line that replaces the usual detail until something else happens.
  note: null,
  progress: 0,
  doneCount: 0,
  progressDetail: '',
  installTelemetry: createInstallTelemetry(),
  releaseNotesUrl: '',
  savedForm: '',
  keepsFocus: false,
  i18n: {
    locale: 'en',
    localeTag: 'en-US',
    name: 'English',
    messages: {},
    languages: [],
    directory: ''
  }
};

const el = {
  profileList: document.getElementById('profileList'),
  selectedProfileName: document.getElementById('selectedProfileName'),
  selectedProfileDir: document.getElementById('selectedProfileDir'),
  languageSelect: document.getElementById('languageSelect'),
  btnTheme: document.getElementById('btnTheme'),
  appVersion: document.getElementById('appVersion'),
  tabs: document.getElementById('tabs'),
  panelUpdate: document.getElementById('panelUpdate'),
  panelSettings: document.getElementById('panelSettings'),
  startView: document.getElementById('startView'),
  planView: document.getElementById('planView'),

  profileName: document.getElementById('profileName'),
  host: document.getElementById('host'),
  productDir: document.getElementById('productDir'),
  productDirHint: document.getElementById('productDirHint'),
  credentialsHint: document.getElementById('credentialsHint'),
  login: document.getElementById('login'),
  licenseKey: document.getElementById('licenseKey'),
  password: document.getElementById('password'),
  fieldLoginWrap: document.getElementById('fieldLoginWrap'),
  fieldLicenseKeyWrap: document.getElementById('fieldLicenseKeyWrap'),
  fieldPasswordWrap: document.getElementById('fieldPasswordWrap'),
  fieldIniBuildsProductWrap: document.getElementById('fieldIniBuildsProductWrap'),
  fieldChannelWrap: document.getElementById('fieldChannelWrap'),
  fieldSinceWrap: document.getElementById('fieldSinceWrap'),
  fieldIniBuildsActivationKeyWrap: document.getElementById('fieldIniBuildsActivationKeyWrap'),
  inibuildsProductId: document.getElementById('inibuildsProductId'),
  inibuildsActivationKey: document.getElementById('inibuildsActivationKey'),
  btnCopyIniBuildsActivationKey: document.getElementById('btnCopyIniBuildsActivationKey'),
  ignoreList: document.getElementById('ignoreList'),
  packageVersion: document.getElementById('packageVersion'),
  rememberAuth: document.getElementById('rememberAuth'),
  channel: document.getElementById('channel'),
  provider: document.getElementById('provider'),

  optNew: document.getElementById('optNew'),
  optFresh: document.getElementById('optFresh'),
  optRepair: document.getElementById('optRepair'),
  freshHint: document.getElementById('freshHint'),

  btnCheckAll: document.getElementById('btnCheckAll'),
  btnNewProfile: document.getElementById('btnNewProfile'),
  btnDeleteProfile: document.getElementById('btnDeleteProfile'),
  btnCheckAppUpdate: document.getElementById('btnCheckAppUpdate'),
  releaseNotesModal: document.getElementById('releaseNotesModal'),
  releaseNotesTitle: document.getElementById('releaseNotesTitle'),
  releaseNotesMeta: document.getElementById('releaseNotesMeta'),
  releaseNotesContent: document.getElementById('releaseNotesContent'),
  btnCloseReleaseNotes: document.getElementById('btnCloseReleaseNotes'),
  btnOpenReleaseNotesPage: document.getElementById('btnOpenReleaseNotesPage'),
  btnSaveProfile: document.getElementById('btnSaveProfile'),
  btnPickDir: document.getElementById('btnPickDir'),
  btnCheck: document.getElementById('btnCheck'),
  btnInstall: document.getElementById('btnInstall'),
  btnRollback: document.getElementById('btnRollback'),
  btnPause: document.getElementById('btnPause'),
  btnCancel: document.getElementById('btnCancel'),
  btnClearLog: document.getElementById('btnClearLog'),
  btnExportDiagnostics: document.getElementById('btnExportDiagnostics'),

  runStatus: document.getElementById('runStatus'),
  runDetail: document.getElementById('runDetail'),
  runLive: document.getElementById('runLive'),
  runButtons: document.getElementById('runButtons'),
  sumVersionCard: document.getElementById('sumVersionCard'),
  sumVersion: document.getElementById('sumVersion'),
  sumSnapshotCard: document.getElementById('sumSnapshotCard'),
  sumSnapshot: document.getElementById('sumSnapshot'),
  sumUpdate: document.getElementById('sumUpdate'),
  sumDelete: document.getElementById('sumDelete'),
  sumDownload: document.getElementById('sumDownload'),
  sumDisk: document.getElementById('sumDisk'),
  planWarnings: document.getElementById('planWarnings'),
  planWarningList: document.getElementById('planWarningList'),
  btnNews: document.getElementById('btnNews'),
  newsModal: document.getElementById('newsModal'),
  newsContent: document.getElementById('newsContent'),
  btnCloseNews: document.getElementById('btnCloseNews'),
  btnDropPlan: document.getElementById('btnDropPlan'),
  optionalPackagesPanel: document.getElementById('optionalPackagesPanel'),
  optionalPackagesList: document.getElementById('optionalPackagesList'),
  planSearch: document.getElementById('planSearch'),
  planActionFilter: document.getElementById('planActionFilter'),
  planPageSize: document.getElementById('planPageSize'),
  btnPlanPrev: document.getElementById('btnPlanPrev'),
  btnPlanNext: document.getElementById('btnPlanNext'),
  planPageInfo: document.getElementById('planPageInfo'),
  progressBar: document.getElementById('progressBar'),
  progressFill: document.getElementById('progressFill'),

  actionsTableBody: document.getElementById('actionsTableBody'),
  logBox: document.getElementById('logBox')
};

const stage = window.makeStage(document.getElementById('stage'));

function t(key, vars = {}) {
  const template = state.i18n.messages[key];
  const raw = typeof template === 'string' ? template : key;

  return Object.entries(vars).reduce((acc, [name, value]) => {
    return acc.replaceAll(`{${name}}`, String(value));
  }, raw);
}

// The first line of a message is its title.
function splitMessage(key, vars) {
  const [title, ...text] = t(key, vars).split('\n');
  return { title: title.replace(/:$/, ''), text: text.join('\n') };
}

function tell(key, vars) {
  void dialogs.tell(splitMessage(key, vars));
}

function ask(key, vars, yes, no) {
  return dialogs.ask({ ...splitMessage(key, vars), yes: t(yes), no: t(no) });
}

function formatVersionLabel(version) {
  const raw = String(version || '').trim();
  if (!raw) {
    return 'v?';
  }

  return /^v/i.test(raw) ? raw : `v${raw}`;
}

function formatPublishedAt(rawValue) {
  const value = String(rawValue || '').trim();
  if (!value) {
    return t('releaseNotes.unknownDate');
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return t('releaseNotes.unknownDate');
  }

  try {
    return new Intl.DateTimeFormat(state.i18n.localeTag || 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function sanitizeReleaseNotesHtml(input) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${String(input || '')}</div>`, 'text/html');
  const root = doc.body.firstElementChild || doc.body;
  const allowedTags = new Set([
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'p', 'ul', 'ol', 'li', 'blockquote', 'hr',
    'pre', 'code', 'strong', 'em', 'b', 'i',
    'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
    'br', 'del'
  ]);

  const walk = (node) => {
    if (!node) {
      return;
    }

    if (node.nodeType === Node.COMMENT_NODE) {
      node.remove();
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return;
    }

    const tagName = String(node.tagName || '').toLowerCase();
    if (!allowedTags.has(tagName)) {
      const replacement = doc.createTextNode(node.textContent || '');
      node.replaceWith(replacement);
      return;
    }

    const rawHref = tagName === 'a'
      ? String(node.getAttribute('href') || '').trim()
      : '';

    for (const attr of Array.from(node.attributes)) {
      node.removeAttribute(attr.name);
    }

    if (tagName === 'a') {
      if (/^https?:\/\//i.test(rawHref)) {
        node.setAttribute('href', rawHref);
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      }
    }

    for (const child of Array.from(node.childNodes)) {
      walk(child);
    }
  };

  for (const child of Array.from(root.childNodes)) {
    walk(child);
  }

  return String(root.innerHTML || '').trim();
}

function buildReleaseNotesHtml(result) {
  const html = sanitizeReleaseNotesHtml(result.releaseBodyHtml || '');
  if (html) {
    return html;
  }

  const markdown = String(result.releaseBody || '').trim();
  if (!markdown) {
    return `<p>${escapeHtml(t('releaseNotes.empty'))}</p>`;
  }

  return `<pre><code>${escapeHtml(markdown)}</code></pre>`;
}

function renderReleaseNotesModal(result) {
  if (!el.releaseNotesContent || !el.releaseNotesMeta || !el.btnOpenReleaseNotesPage) {
    return;
  }

  state.releaseNotesUrl = String(result.releaseUrl || '').trim();

  const latest = formatVersionLabel(result.latestVersion || '');
  const current = formatVersionLabel(result.currentVersion || '');
  const published = formatPublishedAt(result.publishedAt);
  const hasNewVersion = String(result.status || '').trim().toLowerCase() === 'available';

  if (el.releaseNotesTitle) {
    el.releaseNotesTitle.textContent = hasNewVersion
      ? t('panel.releaseNotesAvailable')
      : t('panel.releaseNotes');
  }

  el.releaseNotesMeta.textContent = t('releaseNotes.meta', {
    latest,
    current,
    published
  });

  el.releaseNotesContent.innerHTML = buildReleaseNotesHtml(result);
  el.btnOpenReleaseNotesPage.disabled = !state.releaseNotesUrl;
}

function formatBytes(bytes) {
  const size = Number(bytes || 0);
  if (!Number.isFinite(size) || size <= 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = size;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  const digits = value < 100 && unitIndex > 0 ? 1 : 0;
  const number = new Intl.NumberFormat(state.i18n.localeTag, { maximumFractionDigits: digits }).format(value);
  return `${number} ${units[unitIndex]}`;
}

function formatDownload(summary) {
  const known = Number(summary.downloadSizeKnown || 0);
  const estimatedMax = Number((summary.downloadSizeEstimatedMax ?? summary.downloadSize) || 0);
  const unknownCount = Number(summary.downloadSizeUnknownCount || 0);

  if (unknownCount > 0) {
    if (known > 0 && estimatedMax > known) {
      return `${formatBytes(known)} ${t('common.to')} ${formatBytes(estimatedMax)}`;
    }

    return `${t('common.to')} ${formatBytes(estimatedMax)}`;
  }

  return formatBytes(estimatedMax);
}

function createInstallTelemetry() {
  return {
    startedAt: 0,
    lastTimestamp: 0,
    lastIndex: 0,
    lastBytesDownloaded: 0,
    fileRate: 0,
    bitRate: 0,
    etaSeconds: 0,
    fileSamples: [],
    byteSamples: []
  };
}

function resetInstallTelemetry() {
  state.installTelemetry = createInstallTelemetry();
}

function formatRateNumber(value) {
  const numeric = Number(value || 0);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return '0';
  }

  return new Intl.NumberFormat(state.i18n.localeTag || 'en-US', {
    minimumFractionDigits: numeric < 10 ? 1 : 0,
    maximumFractionDigits: numeric < 10 ? 2 : 1
  }).format(numeric);
}

function formatBitsPerSecond(bitsPerSecond) {
  const raw = Number(bitsPerSecond || 0);
  if (!Number.isFinite(raw) || raw <= 0) {
    return '0 bit/s';
  }

  const units = ['bit/s', 'Kbit/s', 'Mbit/s', 'Gbit/s', 'Tbit/s'];
  let value = raw;
  let unitIndex = 0;

  while (value >= 1000 && unitIndex < units.length - 1) {
    value /= 1000;
    unitIndex += 1;
  }

  return `${formatRateNumber(value)} ${units[unitIndex]}`;
}

function formatEta(seconds) {
  const raw = Number(seconds || 0);
  if (!Number.isFinite(raw) || raw <= 0) {
    return '0:00';
  }

  const rounded = Math.max(0, Math.ceil(raw));
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

function pushTelemetrySample(samples, timestampMs, value, windowMs, maxSamples = 120) {
  const safeSamples = Array.isArray(samples) ? samples : [];
  safeSamples.push({ time: timestampMs, value: Math.max(0, Number(value || 0)) });

  const minTime = timestampMs - Math.max(1000, Number(windowMs || 0));
  while (safeSamples.length > 2 && safeSamples[0].time < minTime) {
    safeSamples.shift();
  }
  while (safeSamples.length > maxSamples) {
    safeSamples.shift();
  }

  return safeSamples;
}

function calculateWindowRate(samples) {
  if (!Array.isArray(samples) || samples.length < 2) {
    return 0;
  }

  const first = samples[0];
  const last = samples[samples.length - 1];
  const deltaValue = Math.max(0, Number(last.value || 0) - Number(first.value || 0));
  const deltaSec = (Number(last.time || 0) - Number(first.time || 0)) / 1000;
  if (!Number.isFinite(deltaSec) || deltaSec <= 0) {
    return 0;
  }

  return deltaValue / deltaSec;
}

function buildProgressTelemetry(progress, hasByteProgress) {
  if (!state.installTelemetry || typeof state.installTelemetry !== 'object') {
    resetInstallTelemetry();
  }

  const telemetry = state.installTelemetry;
  const now = Date.now();
  if (telemetry.startedAt <= 0) {
    telemetry.startedAt = now;
  }

  const total = Math.max(0, Number(progress.total || 0));
  const index = Math.max(0, Number(progress.index || 0));
  const bytesDownloaded = Math.max(0, Number(progress.bytesDownloaded || 0));
  const bytesTotal = Math.max(0, Number(progress.bytesTotal || 0));
  const elapsedSec = Math.max(0, (now - telemetry.startedAt) / 1000);

  telemetry.fileSamples = pushTelemetrySample(telemetry.fileSamples, now, index, 14000, 140);
  if (hasByteProgress) {
    telemetry.byteSamples = pushTelemetrySample(telemetry.byteSamples, now, bytesDownloaded, 9000, 140);
  } else {
    telemetry.byteSamples = [];
  }

  const windowFileRate = calculateWindowRate(telemetry.fileSamples);
  const windowBitRate = hasByteProgress ? calculateWindowRate(telemetry.byteSamples) * 8 : 0;

  if (windowFileRate > 0 || telemetry.fileRate > 0) {
    telemetry.fileRate = telemetry.fileRate > 0
      ? (telemetry.fileRate * 0.82) + (windowFileRate * 0.18)
      : windowFileRate;
  }

  if (hasByteProgress) {
    if (windowBitRate > 0 || telemetry.bitRate > 0) {
      telemetry.bitRate = telemetry.bitRate > 0
        ? (telemetry.bitRate * 0.84) + (windowBitRate * 0.16)
        : windowBitRate;
    }
  } else {
    telemetry.bitRate = 0;
  }

  if (telemetry.fileRate <= 0 && elapsedSec > 1 && index > 0) {
    telemetry.fileRate = index / elapsedSec;
  }

  if (hasByteProgress && telemetry.bitRate <= 0 && elapsedSec > 1 && bytesDownloaded > 0) {
    telemetry.bitRate = (bytesDownloaded * 8) / elapsedSec;
  }

  const ratio = hasByteProgress && bytesTotal > 0
    ? Math.min(1, bytesDownloaded / bytesTotal)
    : total > 0
      ? Math.min(1, index / total)
      : 0;
  const rawEtaSeconds = ratio > 0 && ratio < 1
    ? Math.max(0, (elapsedSec / ratio) - elapsedSec)
    : null;

  if (rawEtaSeconds !== null) {
    telemetry.etaSeconds = telemetry.etaSeconds > 0
      ? (telemetry.etaSeconds * 0.85) + (rawEtaSeconds * 0.15)
      : rawEtaSeconds;
  } else if (ratio >= 1) {
    telemetry.etaSeconds = 0;
  }

  telemetry.lastTimestamp = now;
  telemetry.lastIndex = index;
  telemetry.lastBytesDownloaded = bytesDownloaded;

  return {
    filesPerSecond: telemetry.fileRate > 0 ? formatRateNumber(telemetry.fileRate) : '',
    bitsPerSecond: hasByteProgress && telemetry.bitRate > 0 ? formatBitsPerSecond(telemetry.bitRate) : '',
    eta: telemetry.etaSeconds > 0 ? formatEta(telemetry.etaSeconds) : ''
  };
}

function parseIgnoreListInput(input) {
  return String(input || '')
    .split(/\r?\n/g)
    .map((line) => line.trim().replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/{2,}/g, '/'))
    .filter((line, index, all) => line && !line.startsWith('#') && all.indexOf(line) === index);
}

function formatIgnoreListOutput(entries) {
  if (!Array.isArray(entries) || entries.length === 0) {
    return '';
  }

  return entries.join('\n');
}

function normalizeOptionalPackageAction(value, fallback = 'ignore') {
  const action = String(value || '').trim().toLowerCase();
  if (action === 'install' || action === 'ignore') {
    return action;
  }

  return fallback;
}

function normalizeActionTablePageSize(value, fallback = 100) {
  const parsed = Math.trunc(Number(value));
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  if (!ACTION_TABLE_PAGE_SIZES.includes(parsed)) {
    return fallback;
  }

  return Math.min(parsed, ACTION_TABLE_MAX_ROWS);
}

function normalizeProvider(value, fallback = 'xupdater') {
  const provider = String(value || '').trim().toLowerCase();
  if (UPDATE_PROVIDERS.has(provider)) {
    return provider;
  }

  return fallback;
}

// Every hit keeps its place in the plan, which tells whether the file is finished.
function getFilteredActions(actions) {
  const { action, query } = state.actionTable;
  const text = query.toLowerCase();

  return actions
    .map((item, at) => ({ item, at }))
    .filter(({ item }) => (action === 'all' || item.type === action)
      && (!text || `${item.packageName} ${item.relativePath}`.toLowerCase().includes(text)));
}

function syncActionTableControls(count, totalPages) {
  const { action, page, pageSize, query } = state.actionTable;

  if (el.planSearch.value.trim() !== query) {
    el.planSearch.value = query;
  }
  for (const button of el.planActionFilter.children) {
    button.setAttribute('aria-pressed', String(button.dataset.action === action));
  }
  el.planPageSize.value = String(pageSize);
  el.btnPlanPrev.disabled = page <= 1;
  el.btnPlanNext.disabled = page >= totalPages;

  const from = (page - 1) * pageSize + 1;
  el.planPageInfo.textContent = count === 0
    ? ''
    : t('table.pageInfo', { from, to: Math.min(count, from + pageSize - 1), count });
}

function syncOptionalSelectionFromPlan(optionalPackages) {
  const out = {};

  if (Array.isArray(optionalPackages)) {
    for (const item of optionalPackages) {
      const id = String(item && item.id ? item.id : '').trim();
      if (!id) {
        continue;
      }

      out[id] = normalizeOptionalPackageAction(item.selectedAction, 'ignore');
    }
  }

  state.optionalPackageSelection = out;
}

function escapeHtml(input) {
  return String(input ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function applyI18nToDom() {
  document.title = t('app.windowTitle');
  document.documentElement.lang = state.i18n.localeTag || state.i18n.locale || 'en';

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.getAttribute('data-i18n'));
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    node.setAttribute('placeholder', t(node.getAttribute('data-i18n-placeholder')));
  });

  document.querySelectorAll('[data-i18n-title]').forEach((node) => {
    node.setAttribute('title', t(node.getAttribute('data-i18n-title')));
  });

  document.querySelectorAll('[data-i18n-aria-label]').forEach((node) => {
    node.setAttribute('aria-label', t(node.getAttribute('data-i18n-aria-label')));
  });
}

function safeGetStoredLanguage() {
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function safeSetStoredLanguage(code) {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  } catch {
    // Ignore blocked local storage.
  }
}

function pickPreferredLanguageCode() {
  const available = state.i18n.languages.map((item) => String(item.code || '').toLowerCase());
  if (available.length === 0) {
    return 'en';
  }

  const saved = String(safeGetStoredLanguage() || '').toLowerCase();
  if (saved && available.includes(saved)) {
    return saved;
  }

  if (available.includes('en')) {
    return 'en';
  }

  const navRaw = String(window.navigator.language || '').toLowerCase();
  if (navRaw && available.includes(navRaw)) {
    return navRaw;
  }

  const navBase = navRaw.split('-')[0];
  if (navBase && available.includes(navBase)) {
    return navBase;
  }

  if (available.includes('de')) {
    return 'de';
  }

  return available[0];
}

function renderLanguageOptions() {
  el.languageSelect.innerHTML = '';

  for (const language of state.i18n.languages) {
    const option = document.createElement('option');
    option.value = language.code;
    option.textContent = `${language.name} (${language.code})`;
    el.languageSelect.append(option);
  }

  el.languageSelect.disabled = state.i18n.languages.length === 0;
}

async function loadAndApplyLanguage(code, options = {}) {
  const loaded = await window.aeroApi.loadLanguage({ code });
  state.i18n.locale = String(loaded.code || 'en').toLowerCase();
  state.i18n.localeTag = String(loaded.locale || state.i18n.locale || 'en-US');
  state.i18n.name = String(loaded.name || loaded.code || state.i18n.locale);
  state.i18n.messages = loaded.messages || {};

  if (el.languageSelect.value !== state.i18n.locale) {
    el.languageSelect.value = state.i18n.locale;
  }

  safeSetStoredLanguage(state.i18n.locale);

  applyI18nToDom();
  syncThemeButton();
  syncSaveButton();
  syncActionButtons();
  renderProfiles();
  renderPlan();
  syncProviderFields();

  if (!options.silentLog) {
    log(t('log.languageLoaded', { name: state.i18n.name, code: state.i18n.locale }));
  }
}

function syncThemeButton() {
  el.btnTheme.textContent = t(theme.current() === 'dark' ? 'theme.dark' : 'theme.light');
}

async function initI18n() {
  const result = await window.aeroApi.listLanguages();
  state.i18n.languages = Array.isArray(result.languages) ? result.languages : [];
  state.i18n.directory = String(result.directory || '');
  renderLanguageOptions();

  const preferred = pickPreferredLanguageCode();
  await loadAndApplyLanguage(preferred, { silentLog: true });
}

function timeStamp() {
  const locale = state.i18n.localeTag || state.i18n.locale || undefined;
  return new Date().toLocaleTimeString(locale);
}

function log(message) {
  const line = document.createElement('p');
  const time = document.createElement('time');
  time.textContent = timeStamp();
  line.append(time, ` ${message}\n`);
  el.logBox.append(line);
  requestSync();
}

function setNote(key, vars) {
  state.note = { key, vars };
  syncBand();
}

function setAppVersion(version) {
  el.appVersion.textContent = formatVersionLabel(version);
}

function updateProgress(progress) {
  const hasPackage = state.currentPlan?.summary?.snapshotType === 'inibuilds';
  const bytesTotal = Number(progress.bytesTotal || 0);
  const hasByteProgress = bytesTotal > 0;
  const telemetry = buildProgressTelemetry(progress, hasByteProgress);

  state.note = null;
  state.doneCount = viewModel.doneCount(progress);
  state.progress = Math.max(state.progress, viewModel.overallProgress(progress, hasPackage));
  state.progressDetail = [
    hasByteProgress
      ? t('progress.metaBytes', { downloaded: formatBytes(progress.bytesDownloaded), total: formatBytes(bytesTotal) })
      : t('progress.meta', { index: state.doneCount, total: Number(progress.total || 0) }),
    telemetry.filesPerSecond && t('progress.filesPerSecond', { value: telemetry.filesPerSecond }),
    telemetry.bitsPerSecond,
    telemetry.eta && t('progress.eta', { value: telemetry.eta })
  ].filter(Boolean).join(', ');

  requestSync();
}

// Small files finish faster than the screen can show them.
let isSyncRequested = false;
function requestSync() {
  if (isSyncRequested) {
    return;
  }
  isSyncRequested = true;
  requestAnimationFrame(() => {
    isSyncRequested = false;
    syncBand();
    markDoneRows();
  });
}

function resetProgress() {
  resetInstallTelemetry();
  state.progress = 0;
  state.doneCount = 0;
  state.progressDetail = '';
}

// Back to the choice before a check, with the harmless kind of check selected.
function clearPlan() {
  state.currentPlan = null;
  state.optionalPackageSelection = {};
  state.outcome = '';
  state.note = null;
  Object.assign(state.actionTable, { query: '', action: 'all', page: 1 });
  el.optNew.checked = true;
  resetProgress();
}

function syncNativeMenuState() {
  const snapshot = {
    hasProfile: Boolean(getSelectedProfile()),
    hasPlan: Boolean(state.currentPlan && Array.isArray(state.currentPlan.actions) && state.currentPlan.actions.length > 0),
    checkRunning: state.checkRunning || state.preflightRunning || Boolean(state.checkAll),
    canCheckAll: !el.btnCheckAll.disabled,
    checkAllRunning: Boolean(state.checkAll),
    installRunning: state.installRunning,
    rollbackRunning: state.rollbackRunning,
    installPaused: state.installPaused,
    appUpdateRunning: state.appUpdateRunning
  };

  const key = JSON.stringify(snapshot);
  if (key === lastMenuStateSnapshot) {
    return;
  }

  lastMenuStateSnapshot = key;
  window.aeroApi.updateMenuState(snapshot).catch(() => {
    // Ignore menu sync errors if menu is unavailable in this environment.
  });
}

function isBusy() {
  return state.installRunning || state.checkRunning || state.rollbackRunning || state.preflightRunning || Boolean(state.checkAll);
}

function syncActionButtons() {
  const lockProfileUi = isBusy();
  el.btnCheckAppUpdate.disabled = lockProfileUi || state.appUpdateRunning;
  el.btnCheckAll.disabled = !state.checkAll && (lockProfileUi || state.profiles.length === 0);
  el.btnCheckAll.textContent = !state.checkAll
    ? t('btn.checkAll')
    : t(state.checkAll.isStopping ? 'btn.stopping' : 'btn.stopCheckAll', state.checkAll);
  el.btnNewProfile.disabled = lockProfileUi;
  el.btnSaveProfile.disabled = lockProfileUi;
  el.btnDeleteProfile.disabled = lockProfileUi;
  el.btnPickDir.disabled = lockProfileUi;
  el.provider.disabled = lockProfileUi;
  el.languageSelect.disabled = lockProfileUi || state.i18n.languages.length === 0;
  el.profileList.querySelectorAll('button').forEach((node) => {
    node.disabled = lockProfileUi;
  });
  el.optionalPackagesList.querySelectorAll('input').forEach((node) => {
    node.disabled = lockProfileUi;
  });

  syncBand();
  syncNativeMenuState();
}

function getPhase() {
  return viewModel.bandPhase({
    hasProfile: Boolean(getSelectedProfile()),
    checkRunning: state.checkRunning || state.checks.get(state.selectedProfileId)?.status === 'checking',
    installRunning: state.installRunning,
    installPaused: state.installPaused,
    rollbackRunning: state.rollbackRunning,
    actionCount: state.currentPlan?.actions.length || 0,
    outcome: state.outcome
  });
}

function describePhase(phase) {
  const percent = Math.floor(state.progress * 100);
  const profile = getSelectedProfile();
  const summary = state.currentPlan?.summary;

  switch (phase) {
    case 'idle':
      if (profile.provider === 'inibuilds') {
        return [t('band.idle'), t('band.idle.inibuilds')];
      }
      return [t('band.idle'), Number(profile.packageVersion) > 0
        ? t('band.idle.snapshot', { number: profile.packageVersion })
        : t('band.idle.none')];
    case 'plan':
      return [t('band.plan'), t('band.plan.detail', { count: summary.fileCount, download: formatDownload(summary) })];
    case 'installing':
      return [t('band.installing', { percent }), state.progressDetail];
    case 'paused':
      return [t('band.paused', { percent }), state.progressDetail];
    default:
      return [t(`band.${phase}`), t(`band.${phase}.detail`)];
  }
}

let shownPhase = '';
function syncBand() {
  const phase = getPhase();
  const buttons = viewModel.bandButtons(phase, state.rollbackAvailable);
  const { main, also } = buttons;
  const disabled = buttons.disabled || state.preflightRunning || Boolean(state.checkAll);
  const focused = document.activeElement;
  const wasMain = focused.matches('#runButtons .main');

  for (const button of el.runButtons.children) {
    button.hidden = button.id !== main && !also.includes(button.id);
    button.disabled = disabled;
    button.classList.toggle('main', button.id === main);
  }
  el.btnPause.textContent = t(state.installPaused ? 'btn.resume' : 'btn.pause');
  el.btnCheck.textContent = t({
    checking: 'btn.checking', plan: 'btn.checkAgain', current: 'btn.checkAgain', done: 'btn.checkAgain', failed: 'btn.checkAgain'
  }[phase] || 'btn.checkUpdates');
  // Whoever works by keyboard stays on the main button when it changes.
  if (wasMain || (state.keepsFocus && focused === document.body)) {
    state.keepsFocus = disabled;
    if (!disabled && focused.id !== main) {
      el[main].focus();
    }
  }

  const [now, detail] = describePhase(phase);
  const shownDetail = state.note ? t(state.note.key, state.note.vars) : detail;
  el.runStatus.textContent = now;
  el.runDetail.textContent = shownDetail;
  if (phase !== shownPhase || state.note) {
    el.runLive.textContent = `${now}. ${shownDetail}`;
  }
  shownPhase = phase;

  const isInstalling = phase === 'installing' || phase === 'paused';
  el.progressBar.hidden = !isInstalling;
  el.progressBar.setAttribute('aria-valuenow', Math.floor(state.progress * 100));
  el.progressFill.style.width = `${state.progress * 100}%`;
  el.btnDropPlan.hidden = phase !== 'plan';

  const showsPlan = viewModel.stageSize('update', phase) === 'small';
  el.startView.hidden = showsPlan;
  el.planView.hidden = !showsPlan;
  document.body.dataset.phase = phase;
  document.body.dataset.stage = viewModel.stageSize(document.body.dataset.tab, phase);
  syncStage();
}

function syncStage() {
  const phase = getPhase();
  stage.set({
    type: viewModel.planeType(state.selectedProfileId),
    theme: theme.current(),
    mode: { checking: 'check', installing: 'install', paused: 'install' }[phase] || 'fly',
    progress: state.progress,
    // Nobody watches it in the background, and X-Plane may need the graphics card.
    still: phase === 'paused' || !document.hasFocus()
  });
}

function showTab(tab) {
  document.body.dataset.tab = tab;
  for (const button of el.tabs.children) {
    const isOpen = button.dataset.tab === tab;
    button.setAttribute('aria-selected', String(isOpen));
    button.tabIndex = isOpen ? 0 : -1;
  }
  // The log is not hidden here: a wide window shows it beside the other tabs.
  el.panelUpdate.hidden = tab !== 'update';
  el.panelSettings.hidden = tab !== 'settings';
  syncBand();
}

function onTabKeydown(event) {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!step) {
    return;
  }
  const buttons = [...el.tabs.children];
  const at = buttons.findIndex((button) => button.dataset.tab === document.body.dataset.tab);
  const next = buttons.at((at + step) % buttons.length);
  showTab(next.dataset.tab);
  next.focus();
}

async function refreshRollbackInfo(profileId = '') {
  const id = String(profileId || state.selectedProfileId || '').trim();
  if (!id) {
    state.rollbackAvailable = false;
    syncActionButtons();
    return;
  }

  try {
    const info = await window.aeroApi.getRollbackInfo({ profileId: id });
    state.rollbackAvailable = Boolean(info && info.available);
  } catch {
    state.rollbackAvailable = false;
  }

  syncActionButtons();
}

function getSelectedProfile() {
  if (!state.selectedProfileId) {
    return null;
  }

  return state.profiles.find((item) => item.id === state.selectedProfileId) || null;
}

function getDefaultHostForProvider(provider) {
  const normalized = normalizeProvider(provider, 'xupdater');
  return PROVIDER_DEFAULT_HOSTS[normalized] || DEFAULT_HOST;
}

function isKnownProviderDefaultHost(host) {
  const value = String(host || '').trim();
  return Object.values(PROVIDER_DEFAULT_HOSTS).includes(value);
}

function guessProviderFromHost(host) {
  const value = String(host || '').trim().toLowerCase();
  if (/(^|\.)inibuilds\.com(?=$|\/)|manager\.inibuilds\.com/.test(value)) {
    return 'inibuilds';
  }
  return 'xupdater';
}

function maybeWarnProviderHostMismatch() {
  const provider = normalizeProvider(el.provider.value, 'xupdater');
  const host = String(el.host.value || '').trim();
  if (!host) {
    return;
  }

  const guessed = guessProviderFromHost(host);
  if (!guessed || guessed === provider) {
    lastProviderHostMismatchKey = '';
    return;
  }

  const key = `${provider}::${guessed}::${host}`;
  if (key === lastProviderHostMismatchKey) {
    return;
  }
  lastProviderHostMismatchKey = key;

  const expectedLabel = guessed === 'inibuilds'
    ? t('provider.inibuilds')
    : t('provider.xupdater');

  log(t('log.hintPrefix', {
    message: t('hint.providerHostMismatch', { expected: expectedLabel })
  }));
}

function setWrapVisible(wrap, visible) {
  if (!wrap) {
    return;
  }

  wrap.hidden = !visible;
}

function truncateText(text, maxLen) {
  const raw = String(text || '');
  const max = Number.isFinite(Number(maxLen)) ? Math.max(10, Math.trunc(Number(maxLen))) : 60;
  if (raw.length <= max) {
    return raw;
  }
  return `${raw.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function buildIniBuildsOptionLabel(name, id) {
  const safeId = String(id || '').trim();
  const safeName = String(name || '').trim();
  const suffix = safeId ? ` (#${safeId})` : '';

  if (!safeName) {
    return suffix ? suffix.trim() : '';
  }

  const maxLen = 60;
  const available = Math.max(10, maxLen - suffix.length);
  const trimmedName = truncateText(safeName, available);
  return `${trimmedName}${suffix}`;
}

function setSelectOptions(select, items, selectedValue, selectedName = '') {
  if (!select) {
    return;
  }

  const selected = String(selectedValue || '0');
  const savedName = String(selectedName || '').trim();
  const safeItems = Array.isArray(items) ? items : [];
  const options = [];

  options.push(`<option value="0">${escapeHtml(t('placeholder.inibuildsProduct'))}</option>`);

  const hasSelectedInItems = selected !== '0' && safeItems.some((item) => String(item && item.id ? item.id : '').trim() === selected);
  if (selected !== '0' && !hasSelectedInItems) {
    const savedLabel = savedName
      ? t('placeholder.inibuildsProductSavedNamed', { id: selected, name: savedName })
      : t('placeholder.inibuildsProductSaved', { id: selected });
    options.push(
      `<option value="${escapeHtml(selected)}" selected>${escapeHtml(truncateText(savedLabel, 60))}</option>`
    );
  }

  for (const item of safeItems) {
    const id = String(item && item.id ? item.id : '').trim();
    const name = String(item && item.name ? item.name : '').trim();
    if (!id || id === '0') {
      continue;
    }

    const label = name ? buildIniBuildsOptionLabel(name, id) : `#${id}`;
    const isSelected = id === selected ? ' selected' : '';
    options.push(`<option value="${escapeHtml(id)}"${isSelected}>${escapeHtml(label)}</option>`);
  }

  select.innerHTML = options.join('');
  select.value = selected;
}

function isXPlaneIniBuildsProduct(item) {
  const name = String(item && item.name ? item.name : '').toLowerCase();
  return name.includes('xplane');
}

function filterIniBuildsProductsForUi(items) {
  const safeItems = Array.isArray(items) ? items : [];
  const provider = normalizeProvider(el.provider && el.provider.value ? el.provider.value : '', 'xupdater');
  if (provider !== 'inibuilds') {
    return safeItems;
  }

  return safeItems.filter(isXPlaneIniBuildsProduct);
}

function applyIniBuildsProductsFromPlan(planResult) {
  const products = Array.isArray(planResult && planResult.inibuildsProducts)
    ? planResult.inibuildsProducts
    : [];

  state.inibuildsProducts = filterIniBuildsProductsForUi(products);

  const selectedProfile = getSelectedProfile();
  const selectedId = Number(selectedProfile && selectedProfile.inibuildsProductId
    ? selectedProfile.inibuildsProductId
    : 0);
  const selectedName = String(selectedProfile && selectedProfile.inibuildsProductName
    ? selectedProfile.inibuildsProductName
    : '').trim();
  const formId = Number(el.inibuildsProductId && el.inibuildsProductId.value
    ? el.inibuildsProductId.value
    : 0);
  const desired = formId > 0 ? formId : (selectedId > 0 ? selectedId : 0);
  setSelectOptions(el.inibuildsProductId, state.inibuildsProducts, desired, selectedName);

  syncIniBuildsActivationKeyUi();
}

function getIniBuildsProductNameById(id) {
  const target = String(id || '').trim();
  if (!target || target === '0') {
    return '';
  }

  const fromList = Array.isArray(state.inibuildsProducts)
    ? state.inibuildsProducts.find((item) => String(item && item.id ? item.id : '').trim() === target)
    : null;
  if (fromList && fromList.name) {
    return String(fromList.name).trim();
  }

  const selectedProfile = getSelectedProfile();
  const saved = String(selectedProfile && selectedProfile.inibuildsProductName
    ? selectedProfile.inibuildsProductName
    : '').trim();
  return saved;
}

function getIniBuildsActivationKeyById(id) {
  const target = String(id || '').trim();
  if (!target || target === '0') {
    return '';
  }

  // Primary: from the fetched product list (after check).
  const fromList = Array.isArray(state.inibuildsProducts)
    ? state.inibuildsProducts.find((item) => String(item && item.id ? item.id : '').trim() === target)
    : null;
  const key = fromList && (fromList.activationKey || fromList.productKey || fromList.key)
    ? (fromList.activationKey || fromList.productKey || fromList.key)
    : '';
  if (key) {
    return String(key).trim();
  }

  // Fallback: saved in profile (persisted from prior check).
  const selectedProfile = getSelectedProfile();
  const savedProductId = String(selectedProfile && selectedProfile.inibuildsProductId
    ? selectedProfile.inibuildsProductId
    : '').trim();
  if (savedProductId === target && selectedProfile && selectedProfile.inibuildsActivationKey) {
    return String(selectedProfile.inibuildsActivationKey).trim();
  }

  return '';
}

function syncIniBuildsActivationKeyUi() {
  if (!el.fieldIniBuildsActivationKeyWrap || !el.inibuildsActivationKey) {
    return;
  }

  const provider = normalizeProvider(el.provider.value, 'xupdater');
  const isIniBuilds = provider === 'inibuilds';
  if (!isIniBuilds) {
    el.fieldIniBuildsActivationKeyWrap.hidden = true;
    el.inibuildsActivationKey.value = '';
    if (el.btnCopyIniBuildsActivationKey) {
      el.btnCopyIniBuildsActivationKey.disabled = true;
    }
    return;
  }

  const selectedId = Number(el.inibuildsProductId && el.inibuildsProductId.value
    ? el.inibuildsProductId.value
    : 0);
  const activationKey = getIniBuildsActivationKeyById(selectedId);
  el.inibuildsActivationKey.value = activationKey;
  // Always show the field for iniBuilds so users can see whether a key was loaded.
  el.fieldIniBuildsActivationKeyWrap.hidden = false;
  if (el.btnCopyIniBuildsActivationKey) {
    el.btnCopyIniBuildsActivationKey.disabled = !activationKey;
  }
}

function syncProviderFields(options = {}) {
  const applyHostDefault = Boolean(options.applyHostDefault);
  const forceHostDefault = Boolean(options.forceHostDefault);
  const provider = normalizeProvider(el.provider.value, 'xupdater');
  const isIniBuilds = provider === 'inibuilds';

  // iniBuilds: users typically do not know/enter a license key; we fetch the activation/product key from backend.
  setWrapVisible(el.fieldChannelWrap, !isIniBuilds);
  setWrapVisible(el.fieldLicenseKeyWrap, !isIniBuilds);
  setWrapVisible(el.fieldPasswordWrap, isIniBuilds);
  setWrapVisible(el.fieldIniBuildsProductWrap, isIniBuilds);
  setWrapVisible(el.fieldSinceWrap, !isIniBuilds);

  syncIniBuildsActivationKeyUi();

  // Swap productDir placeholder based on provider.
  if (el.productDir) {
    el.productDir.placeholder = t(isIniBuilds ? 'placeholder.productDir.inibuilds' : 'placeholder.productDir');
    el.productDirHint.textContent = t(isIniBuilds ? 'hint.productDir.inibuilds' : 'hint.productDir');
    el.freshHint.textContent = t(isIniBuilds ? 'mode.fresh.hint.inibuilds' : 'mode.fresh.hint');
    el.credentialsHint.textContent = t(isIniBuilds ? 'hint.credentials.inibuilds' : 'hint.credentials');
  }

  el.licenseKey.disabled = isIniBuilds;
  el.password.disabled = !isIniBuilds;
  if (el.inibuildsProductId) {
    el.inibuildsProductId.disabled = !isIniBuilds;
  }

  const defaultHost = getDefaultHostForProvider(provider);
  const currentHost = String(el.host.value || '').trim();
  if (forceHostDefault || (applyHostDefault && (!currentHost || isKnownProviderDefaultHost(currentHost)))) {
    el.host.value = defaultHost;
  }

  maybeWarnProviderHostMismatch();
}

function collectProfileFromForm() {
  const inibuildsProductId = Number(el.inibuildsProductId && el.inibuildsProductId.value
    ? el.inibuildsProductId.value
    : 0);

  return {
    id: state.selectedProfileId,
    name: el.profileName.value.trim(),
    host: (el.host.value || DEFAULT_HOST).trim(),
    productDir: el.productDir.value.trim(),
    login: el.login.value.trim(),
    licenseKey: el.licenseKey.value.trim(),
    password: el.password.value.trim(),
    inibuildsProductId,
    inibuildsProductName: getIniBuildsProductNameById(inibuildsProductId),
    inibuildsActivationKey: getIniBuildsActivationKeyById(inibuildsProductId),
    ignoreList: parseIgnoreListInput(el.ignoreList.value),
    packageVersion: Number(el.packageVersion.value || '0'),
    rememberAuth: el.rememberAuth.checked,
    provider: normalizeProvider(el.provider.value, 'xupdater'),
    channel: String(el.channel.value || 'release')
  };
}

function fillForm(profile) {
  el.profileName.value = profile?.name || '';
  el.host.value = profile?.host || getDefaultHostForProvider(profile?.provider);
  el.productDir.value = profile?.productDir || '';
  el.login.value = profile?.login || '';
  el.licenseKey.value = profile?.licenseKey || '';
  el.password.value = profile?.password || '';
  if (el.inibuildsProductId) {
    const desired = Number(profile?.inibuildsProductId || 0);
    const desiredName = String(profile?.inibuildsProductName || '').trim();
    setSelectOptions(el.inibuildsProductId, filterIniBuildsProductsForUi(state.inibuildsProducts), desired, desiredName);
  }
  el.ignoreList.value = formatIgnoreListOutput(profile?.ignoreList || []);
  el.packageVersion.value = Number(profile?.packageVersion || 0);
  el.rememberAuth.checked = Boolean(profile?.rememberAuth ?? true);
  el.provider.value = normalizeProvider(profile?.provider, 'xupdater');
  el.channel.value = String(profile?.channel || 'release');
  syncProviderFields();
  // Show saved activation key immediately (before any check).
  syncIniBuildsActivationKeyUi();
  markFormSaved();
}

// The name and the key of an iniBuilds product come from the server, not from the user.
function readTypedForm() {
  return JSON.stringify({
    ...collectProfileFromForm(), inibuildsProductName: '', inibuildsActivationKey: ''
  });
}

function isFormDirty() {
  return readTypedForm() !== state.savedForm;
}

function markFormSaved() {
  state.savedForm = readTypedForm();
  syncSaveButton();
}

function syncSaveButton() {
  el.btnSaveProfile.textContent = t(getSelectedProfile() && !isFormDirty() ? 'btn.saved' : 'btn.saveProfile');
}

async function canLeaveForm() {
  return !isFormDirty() || (await ask('confirm.discard', {}, 'btn.discard', 'btn.keepEditing') && !isBusy());
}

function renderOptionalPackages(packages) {
  el.optionalPackagesPanel.hidden = packages.length === 0;
  el.optionalPackagesList.innerHTML = packages.map((item) => {
    const isWanted = item.selectedAction === 'install';
    const hint = item.detected ? 'optional.detected' : isWanted ? 'optional.added' : 'optional.left';
    return `
      <label class="opt">
        <input type="checkbox" data-id="${escapeHtml(item.id)}" data-name="${escapeHtml(item.name)}"${isWanted ? ' checked' : ''}>
        ${escapeHtml(item.name)}
        <span>${escapeHtml(t(hint))}</span>
      </label>
    `;
  }).join('');
}

function renderActions(actions) {
  const hits = getFilteredActions(actions);
  const { pageSize } = state.actionTable;
  const totalPages = Math.max(1, Math.ceil(hits.length / pageSize));
  state.actionTable.page = Math.min(state.actionTable.page, totalPages);
  const start = (state.actionTable.page - 1) * pageSize;

  el.actionsTableBody.innerHTML = hits.slice(start, start + pageSize).map(({ item, at }) => {
    const isDelete = item.type === 'delete';
    const [folder, file] = viewModel.splitPath(item.relativePath);
    const compressedSize = Number(item.compressedSize || 0);
    const size = isDelete
      ? '–'
      : compressedSize > 0
        ? formatBytes(compressedSize)
        : t('table.sizeMax', { size: formatBytes(item.realSize) });

    return `
      <tr data-at="${at}">
        <td title="${escapeHtml(item.relativePath)}"><em>${escapeHtml(folder)}</em>${escapeHtml(file)}</td>
        <td title="${escapeHtml(item.packageName)}">${escapeHtml(item.packageName)}</td>
        <td${isDelete ? ' class="del"' : ''}>${escapeHtml(t(isDelete ? 'table.filterDelete' : 'table.filterUpdate'))}</td>
        <td>${escapeHtml(size)}</td>
      </tr>
    `;
  }).join('') || `<tr><td colspan="4" class="empty">${escapeHtml(t('table.noFilterMatch'))}</td></tr>`;

  syncActionTableControls(hits.length, totalPages);
  markDoneRows();
}

function markDoneRows() {
  for (const row of el.actionsTableBody.rows) {
    if (!(Number(row.dataset.at) < state.doneCount)) {
      return;
    }
    if (row.cells[2].className !== 'ok') {
      row.cells[2].className = 'ok';
      row.cells[2].textContent = t('table.done');
    }
  }
}

function renderProfiles() {
  const selected = getSelectedProfile();
  el.selectedProfileName.textContent = selected?.name || t('profile.new');
  el.selectedProfileName.title = el.selectedProfileName.textContent;
  el.selectedProfileDir.textContent = selected?.productDir || '';
  el.selectedProfileDir.title = el.selectedProfileDir.textContent;
  el.profileList.innerHTML = '';

  if (!state.profiles.length) {
    const li = document.createElement('li');
    li.innerHTML = `<p>${escapeHtml(t('sidebar.noProfiles'))}</p>`;
    el.profileList.append(li);
    return;
  }

  for (const profile of state.profiles) {
    const li = document.createElement('li');
    li.innerHTML = `
      <button type="button" class="prof fill" aria-current="${profile.id === state.selectedProfileId}"${isBusy() ? ' disabled' : ''}>
        <strong>${escapeHtml(profile.name)}</strong>
        <span></span>
      </button>
    `;
    li.firstElementChild.addEventListener('click', () => {
      void onSelectProfile(profile);
    });
    el.profileList.append(li);
  }
  syncProfileLines();
}

function syncProfileLines() {
  el.profileList.querySelectorAll('.prof').forEach((button, at) => {
    const profile = state.profiles[at];
    const { status = '', result } = state.checks.get(profile.id) || {};
    button.dataset.check = status;
    button.lastElementChild.textContent = status
      ? t(`check.${status}`, { download: status === 'plan' ? formatDownload(result.summary) : '' })
      : t(profile.provider === 'inibuilds' ? 'provider.inibuilds' : 'provider.xupdater');
  });
}

function setCheck(profileId, check) {
  if (check) {
    state.checks.set(profileId, check);
  } else {
    state.checks.delete(profileId);
  }
  syncProfileLines();
}

// Shows what an earlier check has found, as if it had just run.
function showCheck(profileId) {
  const { status, result, at } = state.checks.get(profileId) || {};
  if (status === 'plan' && Date.now() - at < CHECK_MAX_AGE_MS) {
    usePlan(profileId, result);
  } else if (status === 'current' || status === 'failed') {
    state.outcome = status;
  }
}

async function onSelectProfile(profile) {
  if (profile.id === state.selectedProfileId || !(await canLeaveForm())) {
    return;
  }

  state.selectedProfileId = profile.id;
  clearPlan();
  fillForm(profile);
  renderProfiles();
  showCheck(profile.id);
  state.rollbackAvailable = false;
  syncActionButtons();
  el.profileList.querySelector('[aria-current=true]').focus();
  void refreshRollbackInfo(profile.id);
}

async function loadProfiles() {
  state.profiles = await window.aeroApi.listProfiles();

  if (state.profiles.length > 0) {
    if (!state.selectedProfileId || !state.profiles.some((p) => p.id === state.selectedProfileId)) {
      state.selectedProfileId = state.profiles[0].id;
    }

    const selected = getSelectedProfile();
    fillForm(selected);
  } else {
    state.selectedProfileId = null;
    fillForm(null);
  }

  clearPlan();
  renderProfiles();
  showCheck(state.selectedProfileId);
  syncActionButtons();
  await refreshRollbackInfo();
}

async function saveProfile() {
  const profile = collectProfileFromForm();
  const transientCredentials = profile.rememberAuth
    ? null
    : {
        login: profile.login,
        licenseKey: profile.licenseKey,
        password: profile.password
      };

  const result = await window.aeroApi.saveProfile(profile);
  state.profiles = result.allProfiles;
  state.selectedProfileId = result.profile.id;
  state.checks.delete(result.profile.id);
  renderProfiles();
  fillForm(result.profile);
  if (transientCredentials) {
    el.login.value = transientCredentials.login;
    el.licenseKey.value = transientCredentials.licenseKey;
    el.password.value = transientCredentials.password;
    el.rememberAuth.checked = false;
    markFormSaved();
  }
  log(t('log.profileSaved', { name: result.profile.name }));
  if (transientCredentials) {
    return {
      ...result.profile,
      login: transientCredentials.login,
      licenseKey: transientCredentials.licenseKey,
      password: transientCredentials.password
    };
  }

  return result.profile;
}

async function ensureProfileSaved() {
  const selected = getSelectedProfile();
  const inForm = collectProfileFromForm();

  if (!selected) {
    return saveProfile();
  }

  const changed = [
    'name',
    'host',
    'productDir',
    'ignoreList',
    'inibuildsProductId',
    'inibuildsProductName',
    'packageVersion',
    'rememberAuth',
    'provider',
    'channel'
  ].some((key) => String(selected[key] ?? '') !== String(inForm[key] ?? ''));

  const authChanged = Boolean(inForm.rememberAuth) && (
    String(selected.login ?? '') !== String(inForm.login ?? '')
    || String(selected.licenseKey ?? '') !== String(inForm.licenseKey ?? '')
    || String(selected.password ?? '') !== String(inForm.password ?? '')
  );

  if (changed || authChanged) {
    return saveProfile();
  }

  return selected;
}

function renderPlan() {
  if (!state.currentPlan) {
    return;
  }

  const { actions, news, optionalPackages, profileId, summary, warnings } = state.currentPlan;
  const installed = Number(state.profiles.find((item) => item.id === profileId)?.packageVersion || 0);
  const number = (value) => new Intl.NumberFormat(state.i18n.localeTag).format(value);

  el.sumVersionCard.hidden = !summary.version;
  el.sumVersion.textContent = summary.version || '';
  el.btnNews.hidden = !news.some((item) => item.notes);
  el.sumSnapshotCard.hidden = summary.snapshotType === 'inibuilds';
  el.sumSnapshot.textContent = installed > 0
    ? t('summary.snapshotChange', { from: installed, to: summary.snapshotNumber })
    : String(summary.snapshotNumber);
  el.sumUpdate.textContent = t('summary.files', { count: number(summary.fileCount - summary.deleteCount) });
  el.sumDelete.textContent = t('summary.files', { count: number(summary.deleteCount) });
  el.sumDownload.textContent = formatDownload(summary);
  el.sumDisk.textContent = formatBytes(summary.diskSize);

  el.planWarnings.hidden = warnings.length === 0;
  el.planWarningList.innerHTML = warnings.map((text) => `<li>${escapeHtml(text)}</li>`).join('');
  renderOptionalPackages(optionalPackages);
  renderActions(actions);
}

// Checks one profile and remembers the result for the list of profiles.
async function requestPlan(profile, options, credentials) {
  setCheck(profile.id, { status: 'checking' });
  syncActionButtons();
  try {
    const result = await window.aeroApi.checkUpdates({ profileId: profile.id, options, credentials });
    const status = result.actions.length > 0 ? 'plan' : 'current';
    // A plan that repairs or reinstalls is no update, and must not come back by accident.
    setCheck(profile.id, options.fresh || options.repair ? null : { status, result, at: Date.now() });
    return result;
  } catch (error) {
    setCheck(profile.id, { status: 'failed' });
    throw error;
  }
}

function usePlan(profileId, planResult) {
  const optionalPackages = Array.isArray(planResult.optionalPackages)
    ? planResult.optionalPackages
    : [];
  syncOptionalSelectionFromPlan(optionalPackages);

  state.currentPlan = {
    planId: planResult.planId,
    profileId,
    summary: planResult.summary,
    actions: Array.isArray(planResult.actions) ? planResult.actions : [],
    optionalPackages,
    news: planResult.news || [],
    warnings: Array.isArray(planResult.warnings) ? planResult.warnings : []
  };
  state.actionTable.page = 1;
  state.outcome = state.currentPlan.actions.length === 0 ? 'current' : '';
  renderPlan();
}

function typedCredentials() {
  return {
    login: el.login.value.trim(),
    licenseKey: el.licenseKey.value.trim(),
    password: el.password.value.trim()
  };
}

// One after the other, so that one server does not get every request at once.
async function onCheckAll() {
  if (state.checkAll) {
    state.checkAll.isStopping = true;
    syncActionButtons();
    return;
  }

  if (isBusy() || state.profiles.length === 0) {
    return;
  }

  const run = { index: 0, total: 0, isStopping: false };
  state.checkAll = run;
  const checked = [];
  try {
    if (getSelectedProfile()) {
      await ensureProfileSaved();
    }

    const credentialsFor = (profile) => (profile.id === state.selectedProfileId ? typedCredentials() : undefined);
    const wanted = state.profiles.filter((profile) => {
      const reason = viewModel.whyUnchecked(profile, credentialsFor(profile) || {});
      if (reason) {
        setCheck(profile.id, { status: reason });
      }
      return !reason;
    });
    run.total = wanted.length;

    for (const profile of wanted) {
      if (run.isStopping) {
        break;
      }

      run.index += 1;
      checked.push(profile.id);
      const isSelected = profile.id === state.selectedProfileId;
      if (isSelected) {
        clearPlan();
      }
      log(t('log.checkStarted', { name: profile.name }));
      try {
        await requestPlan(profile, {
          beta: profile.channel === 'beta', alpha: profile.channel === 'alpha', fresh: false, repair: false
        }, credentialsFor(profile));
      } catch (error) {
        log(t('log.checkFailed', { name: profile.name, message: error.message }));
      }
      if (isSelected) {
        showCheck(profile.id);
      }
    }
  } catch (error) {
    log(t('log.saveError', { message: error.message }));
    tell('alert.saveFailed', { message: error.message });
  } finally {
    state.checkAll = null;
    syncActionButtons();
  }

  if (checked.length > 0) {
    const count = (status) => checked.filter((id) => state.checks.get(id)?.status === status).length;
    const text = t('log.allChecked', { checked: checked.length, updates: count('plan'), failed: count('failed') });
    log(text);
    el.runLive.textContent = text;
  }
}

async function onCheckUpdates() {
  if (isBusy()) {
    return;
  }

  try {
    state.checkRunning = true;
    state.outcome = '';
    state.note = null;
    resetProgress();
    showTab('update');
    syncActionButtons();

    const profile = await ensureProfileSaved();
    log(t('log.checkStarted', { name: profile.name }));

    const channel = el.channel.value || 'release';
    const options = {
      beta: channel === 'beta',
      alpha: channel === 'alpha',
      fresh: el.optFresh.checked,
      repair: el.optRepair.checked
    };
    if (Object.keys(state.optionalPackageSelection).length > 0) {
      options.optionalPackages = { ...state.optionalPackageSelection };
    }

    if (options.repair) {
      log(t('log.repairModeEnabled'));
    }

    const planResult = await requestPlan(profile, options, typedCredentials());
    applyIniBuildsProductsFromPlan(planResult);
    usePlan(profile.id, planResult);

    const provider = normalizeProvider(el.provider.value, 'xupdater');
    const selectedIniBuildsProductId = Number(el.inibuildsProductId && el.inibuildsProductId.value
      ? el.inibuildsProductId.value
      : 0);
    if (
      provider === 'inibuilds'
      && (!Number.isFinite(selectedIniBuildsProductId) || selectedIniBuildsProductId <= 0)
      && Array.isArray(planResult.inibuildsProducts)
      && planResult.inibuildsProducts.length > 0
      && state.currentPlan.actions.length === 0
    ) {
      state.outcome = '';
      setCheck(profile.id, null);
      showTab('settings');
      setNote('hint.inibuildsSelectProduct');
      log(t('log.hintPrefix', { message: t('hint.inibuildsSelectProduct') }));
    }

    for (const item of state.currentPlan.warnings) {
      log(t('log.hintPrefix', { message: item }));
    }

    const downloadText = formatDownload(planResult.summary);
    log(t('log.planCreated', {
      fileCount: planResult.summary.fileCount,
      download: downloadText
    }));
    if (Number(planResult.summary.ignoredCount || 0) > 0) {
      log(t('log.ignoreApplied', {
        count: planResult.summary.ignoredCount
      }));
    }
    if (Number(planResult.summary.optionalIgnoredCount || 0) > 0) {
      log(t('log.optionalIgnored', {
        count: planResult.summary.optionalIgnoredCount
      }));
    }
    if (Number(planResult.summary.optionalForcedInstallCount || 0) > 0) {
      log(t('log.optionalForcedInstall', {
        count: planResult.summary.optionalForcedInstallCount
      }));
    }
    if (Number(planResult.summary.downloadSizeUnknownCount || 0) > 0) {
      log(t('log.hintPrefix', {
        message: t('log.downloadUnknownHint', {
          count: planResult.summary.downloadSizeUnknownCount
        })
      }));
    }
  } catch (error) {
    state.outcome = 'failed';
    log(t('log.error', { message: error.message }));
    tell(viewModel.isIniBuildsLoginGone(error.message) ? 'alert.inibuildsLoginGone' : 'alert.checkFailed', { message: error.message });
  } finally {
    state.checkRunning = false;
    syncActionButtons();
  }
}

// What could get in the way of an installation. It never throws: not knowing is no reason to stop.
async function preflight(payload) {
  const focused = document.activeElement;
  state.preflightRunning = true;
  syncActionButtons();
  try {
    return await window.aeroApi.preflight(payload);
  } catch {
    return { missingSpace: null, xplaneRunning: null };
  } finally {
    state.preflightRunning = false;
    syncActionButtons();
    if (document.activeElement === document.body) {
      focused.focus();
    }
  }
}

async function canInstall(plan) {
  const { missingSpace, xplaneRunning } = await preflight({ profileId: plan.profileId, planId: plan.planId });
  if (!missingSpace) {
    log(t('log.spaceUnknown'));
  } else if (missingSpace.length > 0) {
    const missing = missingSpace.map(({ place, bytes }) => t('alert.noSpaceAt', { place, size: formatBytes(bytes) })).join(' ');
    log(t('log.error', { message: missing }));
    tell('alert.noSpace', { missing });
    return false;
  }

  if (xplaneRunning === null) {
    log(t('log.xplaneUnknown'));
  } else if (xplaneRunning && !(await ask('confirm.xplaneRunning', {}, 'btn.installAnyway', 'btn.cancel'))) {
    return false;
  }

  return state.currentPlan === plan;
}

async function onInstallUpdates() {
  if (!state.currentPlan) {
    tell('alert.noPlan');
    return;
  }

  if (isBusy() || !(await canInstall(state.currentPlan))) {
    return;
  }

  try {
    state.outcome = '';
    state.note = null;
    resetProgress();
    state.progressDetail = t('progress.meta', { index: 0, total: state.currentPlan.actions.length });
    state.installRunning = true;
    state.installPaused = false;
    // Whatever happens now, the result of the check no longer fits.
    setCheck(state.currentPlan.profileId, null);
    showTab('update');
    renderPlan();
    syncActionButtons();
    log(t('log.installStarted'));

    const result = await window.aeroApi.installUpdates({
      profileId: state.currentPlan.profileId,
      planId: state.currentPlan.planId
    });
    // The question whether to cancel has no point any more.
    dialogs.close();

    if (result && result.cancelled) {
      state.outcome = 'cancelled';
      log(t('log.installCancelled'));
      state.currentPlan = null;
      log(t('log.runCheckAgain'));
      await refreshRollbackInfo();
      return;
    }

    log(t('log.installFinished', { updated: result.updated, deleted: result.deleted }));
    const provider = normalizeProvider(el.provider.value, 'xupdater');
    const isIniBuilds = provider === 'inibuilds' || String(result && result.snapshotType ? result.snapshotType : '') === 'inibuilds';
    if (!isIniBuilds) {
      log(t('log.newSnapshot', { number: result.snapshotNumber, type: result.snapshotType }));
      const newSnapshotNumber = Number(result.snapshotNumber);
      if (Number.isFinite(newSnapshotNumber) && newSnapshotNumber >= 0) {
        const selectedIndex = state.profiles.findIndex((item) => item.id === state.currentPlan.profileId);
        if (selectedIndex >= 0) {
          state.profiles[selectedIndex].packageVersion = newSnapshotNumber;
        }
        el.packageVersion.value = newSnapshotNumber;
        markFormSaved();
      }
    }

    setCheck(state.currentPlan.profileId, { status: 'current' });
    clearPlan();
    state.outcome = 'done';
    state.note = { key: 'band.done.files', vars: { updated: result.updated, deleted: result.deleted } };
    await refreshRollbackInfo();
  } catch (error) {
    dialogs.close();
    const msg = String(error && error.message ? error.message : error);
    if (/cancelled by user|abgebrochen/i.test(msg)) {
      state.outcome = 'cancelled';
      log(t('log.installCancelled'));
      state.currentPlan = null;
      log(t('log.runCheckAgain'));
      await refreshRollbackInfo();
    } else {
      state.outcome = 'failed';
      log(t('log.installError', { message: msg }));
      tell('alert.installFailed', { message: msg });
    }
  } finally {
    state.installRunning = false;
    state.installPaused = false;
    syncActionButtons();
  }
}

async function onTogglePauseInstall() {
  if (!state.installRunning) {
    return;
  }

  try {
    if (state.installPaused) {
      await window.aeroApi.resumeInstall();
      state.installPaused = false;
      log(t('log.installResumed'));
    } else {
      await window.aeroApi.pauseInstall();
      state.installPaused = true;
      log(t('log.pauseRequested'));
    }
  } catch (error) {
    log(t('log.pauseError', { message: error.message }));
    tell('alert.pauseFailed', { message: error.message });
  } finally {
    syncActionButtons();
  }
}

async function onCheckAppUpdate() {
  if (state.appUpdateRunning || state.rollbackRunning) {
    return;
  }

  try {
    state.appUpdateRunning = true;
    syncActionButtons();
    setNote('status.appUpdateChecking');
    log(t('log.appUpdateChecking'));

    const result = await window.aeroApi.checkAppUpdate();
    setAppVersion(result.currentVersion);

    if (result.status === 'available') {
      setNote('status.appUpdateAvailable');
      log(t('log.appUpdateAvailable', {
        latest: result.latestVersion,
        current: result.currentVersion
      }));
      renderReleaseNotesModal(result);
      el.releaseNotesModal.showModal();

      return;
    }

    setNote('status.appUpToDate');
    log(t('log.appUpToDate', {
      current: result.currentVersion
    }));
  } catch (error) {
    setNote('status.appUpdateError');
    log(t('log.appUpdateError', { message: error.message }));
    tell('alert.appUpdateFailed', { message: error.message });
  } finally {
    state.appUpdateRunning = false;
    syncActionButtons();
  }
}

async function onCreateNewProfile() {
  if (!(await canLeaveForm())) {
    return;
  }

  state.selectedProfileId = null;
  clearPlan();
  fillForm(null);
  el.provider.value = 'xupdater';
  syncProviderFields({ forceHostDefault: true });
  markFormSaved();
  renderProfiles();
  state.rollbackAvailable = false;
  syncActionButtons();
  showTab('settings');
  el.profileName.focus();
}

async function onRollbackLastInstall() {
  const selected = getSelectedProfile();
  if (!selected || isBusy()) {
    return;
  }

  if (!state.rollbackAvailable) {
    tell('alert.rollbackUnavailable');
    return;
  }

  const { xplaneRunning } = await preflight({ profileId: selected.id });
  if (xplaneRunning === null) {
    log(t('log.xplaneUnknown'));
  }

  const question = xplaneRunning ? 'confirm.rollbackRunning' : 'confirm.rollbackInstall';
  const yes = await ask(question, { name: selected.name }, 'btn.rollback', 'btn.keep');
  if (!yes || isBusy()) {
    return;
  }

  try {
    state.rollbackRunning = true;
    setCheck(selected.id, null);
    state.outcome = '';
    state.note = null;
    showTab('update');
    syncActionButtons();
    log(t('log.rollbackStarted'));

    const result = await window.aeroApi.rollbackLastInstall({
      profileId: selected.id
    });

    const restoredSnapshotNumber = Number(result.sourceSnapshotNumber);
    if (Number.isFinite(restoredSnapshotNumber) && restoredSnapshotNumber >= 0) {
      const selectedIndex = state.profiles.findIndex((item) => item.id === selected.id);
      if (selectedIndex >= 0) {
        state.profiles[selectedIndex].packageVersion = restoredSnapshotNumber;
      }
      el.packageVersion.value = restoredSnapshotNumber;
      markFormSaved();
    }

    clearPlan();
    state.note = { key: 'status.rollbackCompleted' };
    log(t('log.rollbackFinished', {
      restored: Number(result.restored || 0),
      removed: Number(result.removed || 0)
    }));
    log(t('log.runCheckAgain'));
  } catch (error) {
    const message = String(error && error.message ? error.message : error);
    state.outcome = 'failed';
    log(t('log.rollbackError', { message }));
    tell('alert.rollbackFailed', { message });
  } finally {
    state.rollbackRunning = false;
    await refreshRollbackInfo(selected.id);
    syncActionButtons();
  }
}

async function onSaveProfileClicked() {
  try {
    const before = getSelectedProfile()?.productDir;
    await saveProfile();
    if (state.currentPlan && getSelectedProfile().productDir !== before) {
      clearPlan();
      syncActionButtons();
    }
  } catch (error) {
    log(t('log.saveError', { message: error.message }));
    tell('alert.saveFailed', { message: error.message });
  }
}

async function onDeleteProfileClicked() {
  const selected = getSelectedProfile();
  if (!selected) {
    return;
  }

  const yes = await ask('confirm.deleteProfile', { name: selected.name }, 'btn.deleteProfile', 'btn.keep');
  if (!yes || isBusy()) {
    return;
  }

  try {
    state.profiles = await window.aeroApi.deleteProfile(selected.id);
    state.selectedProfileId = state.profiles[0]?.id || null;
    await loadProfiles();
    log(t('log.profileDeleted', { name: selected.name }));
  } catch (error) {
    log(t('log.deleteError', { message: error.message }));
    tell('alert.deleteFailed', { message: error.message });
  }
}

async function onPickDirectoryClicked() {
  try {
    const chosen = await window.aeroApi.pickDirectory();
    if (chosen) {
      el.productDir.value = chosen;
      syncSaveButton();
    }
  } catch (error) {
    log(t('log.pickDirError', { message: error.message }));
    tell('alert.pickDirFailed', { message: error.message });
  }
}

function onClearLog() {
  el.logBox.textContent = '';
}

async function onOpenSelectedProfileDirectory() {
  const selected = getSelectedProfile();
  const targetPath = String(el.productDir.value || selected?.productDir || '').trim();

  if (!targetPath) {
    return;
  }

  try {
    await window.aeroApi.openPath(targetPath);
  } catch (error) {
    log(t('log.openPathError', { message: error.message }));
    tell('alert.openPathFailed', { message: error.message });
  }
}

function buildDiagnosticsExportPayload() {
  const selected = getSelectedProfile();
  const profileSummaries = state.profiles.map((profile) => {
    const productDir = String(profile.productDir || '').trim();
    const depth = productDir
      ? productDir.split(/[\\/]+/).filter(Boolean).length
      : 0;

    return {
      id: String(profile.id || ''),
      host: String(profile.host || ''),
      provider: normalizeProvider(profile.provider, 'xupdater'),
      channel: String(profile.channel || 'release'),
      packageVersion: Number(profile.packageVersion || 0),
      rememberAuth: Boolean(profile.rememberAuth),
      ignoreRuleCount: Array.isArray(profile.ignoreList) ? profile.ignoreList.length : 0,
      productDirDepth: depth,
      profileNameLength: String(profile.name || '').length
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    ui: {
      selectedProfileId: selected ? selected.id : null,
      checkRunning: state.checkRunning,
      installRunning: state.installRunning,
      installPaused: state.installPaused,
      appUpdateRunning: state.appUpdateRunning
    },
    language: {
      code: state.i18n.locale,
      locale: state.i18n.localeTag
    },
    profiles: {
      count: profileSummaries.length,
      items: profileSummaries
    },
    currentPlan: state.currentPlan
      ? {
          profileId: state.currentPlan.profileId,
          planId: state.currentPlan.planId,
          summary: state.currentPlan.summary || {},
          actionCount: Array.isArray(state.currentPlan.actions) ? state.currentPlan.actions.length : 0,
          optionalPackageCount: Array.isArray(state.currentPlan.optionalPackages)
            ? state.currentPlan.optionalPackages.length
            : 0
        }
      : null,
    logText: String(el.logBox.textContent || '')
  };
}

async function onExportProfilesFromMenu() {
  try {
    if (!Array.isArray(state.profiles) || state.profiles.length === 0) {
      tell('alert.noProfilesToExport');
      return;
    }

    const result = await window.aeroApi.exportProfiles({});
    if (!result || !result.saved) {
      return;
    }

    setNote('status.profilesExported', { count: result.count });
    log(t('log.profilesExported', { count: result.count, path: result.path }));
  } catch (error) {
    log(t('log.profilesExportError', { message: error.message }));
    tell('alert.profilesExportFailed', { message: error.message });
  }
}

async function onImportProfilesFromMenu() {
  if (!(await canLeaveForm())) {
    return;
  }

  try {
    const result = await window.aeroApi.importProfiles();
    if (!result || !result.imported) {
      return;
    }

    state.profiles = Array.isArray(result.allProfiles) ? result.allProfiles : [];
    if (!state.profiles.some((item) => item.id === state.selectedProfileId)) {
      state.selectedProfileId = state.profiles[0]?.id || null;
    }

    const selected = getSelectedProfile();
    fillForm(selected || null);

    clearPlan();
    state.checks.clear();
    renderProfiles();
    syncActionButtons();
    void refreshRollbackInfo();

    setNote('status.profilesImported', { count: result.importedCount });
    log(t('log.profilesImported', {
      count: result.importedCount,
      created: result.createdCount,
      updated: result.updatedCount,
      path: result.path
    }));

    if (Number(result.warningCount || 0) > 0 && Array.isArray(result.warnings)) {
      for (const warning of result.warnings) {
        log(t('log.hintPrefix', { message: warning }));
      }
    }

    if (Number(result.errorCount || 0) > 0 && Array.isArray(result.errors)) {
      for (const entry of result.errors.slice(0, 8)) {
        log(t('log.hintPrefix', { message: entry }));
      }
    }
  } catch (error) {
    log(t('log.profilesImportError', { message: error.message }));
    tell('alert.profilesImportFailed', { message: error.message });
  }
}

async function onExportDiagnosticsFromMenu() {
  try {
    const diagnostics = buildDiagnosticsExportPayload();
    const result = await window.aeroApi.exportDiagnostics(diagnostics);
    if (!result || !result.saved) {
      return;
    }

    setNote('status.diagnosticsExported');
    log(t('log.diagnosticsExported', { path: result.path }));
  } catch (error) {
    log(t('log.diagnosticsExportError', { message: error.message }));
    tell('alert.diagnosticsExportFailed', { message: error.message });
  }
}

async function handleMenuAction(action) {
  if (document.querySelector('dialog[open]')) {
    // Escape is also the shortcut for cancelling the installation.
    if (action === MENU_ACTIONS.UPDATES_CANCEL) {
      dialogs.close();
    }
    return;
  }

  switch (String(action || '')) {
    case MENU_ACTIONS.PROFILE_NEW:
      await onCreateNewProfile();
      return;
    case MENU_ACTIONS.PROFILE_SAVE:
      await onSaveProfileClicked();
      return;
    case MENU_ACTIONS.PROFILE_DELETE:
      await onDeleteProfileClicked();
      return;
    case MENU_ACTIONS.PROFILE_IMPORT:
      await onImportProfilesFromMenu();
      return;
    case MENU_ACTIONS.PROFILE_EXPORT:
      await onExportProfilesFromMenu();
      return;
    case MENU_ACTIONS.PROFILE_OPEN_DIR:
      await onOpenSelectedProfileDirectory();
      return;
    case MENU_ACTIONS.UPDATES_CHECK:
      await onCheckUpdates();
      return;
    case MENU_ACTIONS.UPDATES_CHECK_ALL:
      await onCheckAll();
      return;
    case MENU_ACTIONS.UPDATES_INSTALL:
      await onInstallUpdates();
      return;
    case MENU_ACTIONS.UPDATES_PAUSE_RESUME:
      await onTogglePauseInstall();
      return;
    case MENU_ACTIONS.UPDATES_CANCEL:
      await onCancelInstall();
      return;
    case MENU_ACTIONS.APP_EXPORT_DIAGNOSTICS:
      await onExportDiagnosticsFromMenu();
      return;
    case MENU_ACTIONS.APP_CHECK_UPDATE:
      await onCheckAppUpdate();
      return;
    case MENU_ACTIONS.LOG_CLEAR:
      onClearLog();
      return;
    default:
      return;
  }
}

async function onCancelInstall() {
  if (!state.installRunning) {
    return;
  }

  const yes = await ask('confirm.cancelInstall', {}, 'btn.cancelInstall', 'btn.continueInstall');
  if (!yes || !state.installRunning) {
    return;
  }

  try {
    await window.aeroApi.cancelInstall();
    state.installPaused = false;
    syncActionButtons();
    setNote('status.cancelRequested');
    log(t('log.cancelRequested'));
  } catch (error) {
    log(t('log.cancelError', { message: error.message }));
    tell('alert.cancelFailed', { message: error.message });
  }
}

function onPlanSearchChanged() {
  state.actionTable.query = String(el.planSearch.value || '').trim();
  state.actionTable.page = 1;
  renderActions(state.currentPlan?.actions || []);
}

function onPlanActionFilterChanged(event) {
  if (!event.target.dataset.action) {
    return;
  }
  state.actionTable.action = event.target.dataset.action;
  state.actionTable.page = 1;
  renderActions(state.currentPlan?.actions || []);
}

function onPlanPageSizeChanged() {
  state.actionTable.pageSize = normalizeActionTablePageSize(
    el.planPageSize.value,
    state.actionTable.pageSize
  );
  state.actionTable.page = 1;
  renderActions(state.currentPlan?.actions || []);
}

function onPlanPrevPage() {
  state.actionTable.page = Math.max(1, Number(state.actionTable.page || 1) - 1);
  renderActions(state.currentPlan?.actions || []);
}

function onPlanNextPage() {
  state.actionTable.page = Number(state.actionTable.page || 1) + 1;
  renderActions(state.currentPlan?.actions || []);
}

async function onOptionalPackageSelectionChanged({ target }) {
  if (isBusy()) {
    return;
  }

  const action = target.checked ? 'install' : 'ignore';
  state.optionalPackageSelection[target.dataset.id] = action;
  log(t('log.optionalSelectionChanged', {
    name: target.dataset.name,
    action: t(target.checked ? 'optional.actionInstall' : 'optional.actionIgnore')
  }));

  await onCheckUpdates();
}

function onShowNews() {
  el.newsContent.innerHTML = state.currentPlan.news.map((item) => `
    <h3>${escapeHtml(item.name)} ${escapeHtml(item.version)}</h3>
    <p>${escapeHtml(item.notes)}</p>`).join('');
  el.newsModal.showModal();
  el.newsContent.scrollTop = 0;
}

function onDropPlan() {
  state.currentPlan = null;
  syncActionButtons();
  document.querySelector('[name=mode]:checked').focus();
}

function wireEvents() {
  el.btnCheckAll.addEventListener('click', () => {
    void onCheckAll();
  });
  el.btnNewProfile.addEventListener('click', () => {
    void onCreateNewProfile();
  });
  el.panelSettings.addEventListener('input', syncSaveButton);
  el.panelSettings.addEventListener('change', syncSaveButton);
  el.btnSaveProfile.addEventListener('click', () => {
    void onSaveProfileClicked();
  });
  el.btnDeleteProfile.addEventListener('click', () => {
    void onDeleteProfileClicked();
  });
  el.btnPickDir.addEventListener('click', () => {
    void onPickDirectoryClicked();
  });
  el.provider.addEventListener('change', () => {
    syncProviderFields({ applyHostDefault: true });
  });

  if (el.inibuildsProductId) {
    el.inibuildsProductId.addEventListener('change', () => {
      syncIniBuildsActivationKeyUi();
    });
  }

  if (el.btnCopyIniBuildsActivationKey && el.inibuildsActivationKey) {
    el.btnCopyIniBuildsActivationKey.addEventListener('click', async () => {
      const value = String(el.inibuildsActivationKey.value || '').trim();
      if (!value) {
        return;
      }
      try {
        await navigator.clipboard.writeText(value);
        setNote('status.copied');
        log(t('log.copiedToClipboard'));
      } catch {
        // Fallback: show value so user can copy manually.
        void dialogs.tell({ title: t('prompt.copyManual'), value });
      }
    });
  }

  el.languageSelect.addEventListener('change', async () => {
    try {
      await loadAndApplyLanguage(el.languageSelect.value);
    } catch (error) {
      tell('alert.i18nLoadFailed', { message: error.message });
    }
  });

  el.btnTheme.addEventListener('click', theme.toggle);
  window.addEventListener('themechange', () => {
    syncThemeButton();
    syncStage();
  });
  window.addEventListener('focus', syncStage);
  window.addEventListener('blur', syncStage);
  el.btnCheckAppUpdate.addEventListener('click', () => {
    void onCheckAppUpdate();
  });
  el.btnCloseReleaseNotes.addEventListener('click', () => {
    el.releaseNotesModal.close();
  });
  if (el.btnOpenReleaseNotesPage) {
    el.btnOpenReleaseNotesPage.addEventListener('click', async () => {
      if (!state.releaseNotesUrl) {
        return;
      }

      try {
        await window.aeroApi.openExternalUrl(state.releaseNotesUrl);
      } catch (error) {
        tell('alert.openReleasePageFailed', { message: error.message });
      }
    });
  }
  el.btnCheck.addEventListener('click', () => {
    void onCheckUpdates();
  });
  el.btnInstall.addEventListener('click', () => {
    void onInstallUpdates();
  });
  el.btnPause.addEventListener('click', () => {
    void onTogglePauseInstall();
  });
  el.btnCancel.addEventListener('click', () => {
    void onCancelInstall();
  });
  if (el.btnRollback) {
    el.btnRollback.addEventListener('click', () => {
      void onRollbackLastInstall();
    });
  }
  el.planSearch.addEventListener('input', onPlanSearchChanged);
  el.planActionFilter.addEventListener('click', onPlanActionFilterChanged);
  el.planPageSize.addEventListener('change', onPlanPageSizeChanged);
  el.btnPlanPrev.addEventListener('click', onPlanPrevPage);
  el.btnPlanNext.addEventListener('click', onPlanNextPage);
  el.btnNews.addEventListener('click', onShowNews);
  el.btnCloseNews.addEventListener('click', () => {
    el.newsModal.close();
  });
  el.btnDropPlan.addEventListener('click', onDropPlan);
  el.btnClearLog.addEventListener('click', onClearLog);
  el.btnExportDiagnostics.addEventListener('click', () => {
    void onExportDiagnosticsFromMenu();
  });
  el.tabs.addEventListener('click', (event) => {
    if (event.target.dataset.tab) {
      showTab(event.target.dataset.tab);
    }
  });
  el.tabs.addEventListener('keydown', onTabKeydown);
  el.optionalPackagesList.addEventListener('change', (event) => {
    void onOptionalPackageSelectionChanged(event);
  });

  window.aeroApi.onMenuAction((action) => {
    void handleMenuAction(action);
  });

  let lastLoggedPercent = -1;
  window.aeroApi.onProgress((progress) => {
    updateProgress(progress);
    const percent = Math.floor(state.progress * 100);
    const msg = `${progress.index}/${progress.total} ${progress.message}`;

    // During byte-level download progress (bytesTotal > 0) only log on percent change
    // to avoid spamming the UI log with identical lines every 250 ms.
    const bytesTotal = Number(progress.bytesTotal || 0);
    const bytesDownloaded = Number(progress.bytesDownloaded || 0);
    const hasByteProgress = bytesTotal > 0;
    if (hasByteProgress) {
      const currentPercent = `${percent}%`;
      if (currentPercent !== lastLoggedPercent) {
        lastLoggedPercent = currentPercent;
        log(`${progress.message} — ${currentPercent} (${formatBytes(bytesDownloaded)} / ${formatBytes(bytesTotal)})`);
      }
    } else {
      lastLoggedPercent = -1;
      log(msg);
    }
  });
}

async function init() {
  wireEvents();
  try {
    await initI18n();
  } catch (error) {
    const message = String(error && error.message ? error.message : error);
    await dialogs.tell({ title: 'i18n init failed', text: message });
  }
  try {
    const appVersion = await window.aeroApi.getAppVersion();
    setAppVersion(appVersion);
  } catch {
    setAppVersion('');
  }

  await loadProfiles();
  syncProviderFields();
  showTab(state.profiles.length > 0 ? 'update' : 'settings');
  syncActionButtons();
  log(t('log.startup'));
}

init().catch((error) => {
  const message = String(error && error.message ? error.message : error);
  if (Object.keys(state.i18n.messages).length > 0) {
    tell('alert.startupFailed', { message });
  } else {
    dialogs.tell({ title: 'Startup error', text: message });
  }
});
