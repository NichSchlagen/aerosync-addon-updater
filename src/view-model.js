'use strict';

/* What the page shows, decided without the page, so that node:test can check it. */
(() => {
  // Files that are finished. The engines report a file when they start with it.
  function doneCount(progress) {
    return Math.max(0, Number(progress.index || 0) - 1);
  }

  const viewModel = {
    doneCount,

    bandPhase({ hasProfile, checkRunning, installRunning, installPaused, rollbackRunning, actionCount, outcome }) {
      if (rollbackRunning) {
        return 'rolling';
      }
      if (installRunning) {
        return installPaused ? 'paused' : 'installing';
      }
      if (checkRunning) {
        return 'checking';
      }
      if (!hasProfile) {
        return outcome === 'failed' ? 'failed' : 'new';
      }
      return outcome !== 'failed' && actionCount > 0 ? 'plan' : outcome || 'idle';
    },

    // One main button names the next step, others appear only when they can be used.
    bandButtons(phase, rollbackAvailable) {
      if (phase === 'plan') {
        return { main: 'btnInstall', also: ['btnCheck'], disabled: false };
      }
      if (phase === 'installing' || phase === 'paused') {
        return { main: 'btnPause', also: ['btnCancel'], disabled: false };
      }
      const disabled = phase === 'checking' || phase === 'rolling';
      const canRollBack = rollbackAvailable && !disabled && phase !== 'new';
      return { main: 'btnCheck', also: canRollBack ? ['btnRollback'] : [], disabled };
    },

    // Before a check the stage gets the free space, afterwards the file list does.
    stageSize(tab, phase) {
      return tab === 'update' && !['plan', 'installing', 'paused'].includes(phase) ? 'tall' : 'small';
    },

    // From 0 to 1. iniBuilds downloads one package first: that is the first half, the files are the second.
    overallProgress(progress, hasPackage) {
      const total = Number(progress.total || 0);
      const files = total > 0 ? Math.min(1, doneCount(progress) / total) : 0;
      if (!hasPackage) {
        return files;
      }
      if (/^DOWNLOAD\b/.test(progress.message)) {
        const bytes = Number(progress.bytesTotal || 0);
        return bytes > 0 ? Math.min(1, Number(progress.bytesDownloaded || 0) / bytes) / 2 : 0;
      }
      return 0.5 + files / 2;
    },

    // Comes from the id, so that an aircraft keeps its shape when the list changes.
    planeType(profileId) {
      return [...String(profileId || '')].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4;
    },

    // Why a profile is left out when all are checked, or ''. iniBuilds has switched off the sign-in,
    // and a check there may download the whole package.
    whyUnchecked(profile, credentials) {
      if (profile.provider === 'inibuilds') {
        return 'skipped';
      }
      const hasLogin = credentials.login || profile.login;
      return hasLogin && (credentials.licenseKey || profile.licenseKey) ? '' : 'login';
    },

    // 404 on the sign-in address: iniBuilds has switched it off, so no password can work.
    isIniBuildsLoginGone(message) {
      return /iniBuilds authentication failed \(direct-auth: HTTP 404\b/.test(message);
    },

    splitPath(relativePath) {
      const path = String(relativePath || '');
      const cut = path.lastIndexOf('/') + 1;
      return [path.slice(0, cut), path.slice(cut)];
    }
  };

  if (typeof module === 'object') {
    module.exports = viewModel;
  } else {
    window.viewModel = viewModel;
  }
})();
