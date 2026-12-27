'use strict';

/* What the page shows, decided without the page, so that node:test can check it. */
(() => {
  const viewModel = {
    // Before a check the stage gets the free space, afterwards the file list does.
    stageSize(tab, phase) {
      return tab === 'update' && !['plan', 'installing', 'paused'].includes(phase) ? 'tall' : 'small';
    }
  };

  if (typeof module === 'object') {
    module.exports = viewModel;
  } else {
    window.viewModel = viewModel;
  }
})();
