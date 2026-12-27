'use strict';

/* One dialog for every question and message. Unlike alert() and confirm() it does not stop the page. */
window.dialogs = (() => {
  const byId = (id) => document.getElementById(id);
  const box = byId('ask');
  let settle = null;

  function close(answer = false) {
    box.close();
    settle?.(answer);
    settle = null;
  }

  function open({ title, text = '', value = '', yes = '', no = '' }) {
    close();
    byId('askTitle').textContent = title;
    byId('askText').textContent = text;
    byId('askText').hidden = !text;
    byId('askValue').value = value;
    byId('askValue').hidden = !value;
    byId('askYes').textContent = yes;
    byId('askNo').textContent = no;
    byId('askYes').hidden = byId('askNo').hidden = !yes;
    byId('askClose').hidden = Boolean(yes);

    box.showModal();
    // Enter must not delete or cancel anything by accident.
    (yes ? byId('askNo') : byId('askClose')).focus();
    if (value) {
      byId('askValue').select();
    }
    return new Promise((resolve) => {
      settle = resolve;
    });
  }

  byId('askYes').addEventListener('click', () => close(true));
  byId('askNo').addEventListener('click', () => close());
  byId('askClose').addEventListener('click', () => close());
  // Handled here, so that Escape does not reach the native menu, where it cancels the installation.
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && box.open) {
      event.preventDefault();
      close();
    }
  });

  return { ask: open, tell: open, close, isOpen: () => box.open };
})();
