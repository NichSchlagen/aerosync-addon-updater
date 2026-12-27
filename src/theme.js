'use strict';

/* Dark or light. Follows the system until the user picks one. Loaded in the head, so that the first paint is right. */
window.theme = (() => {
  const KEY = 'aerosync.theme';
  const system = window.matchMedia('(prefers-color-scheme: light)');

  function stored() {
    try {
      const value = window.localStorage.getItem(KEY);
      return ['dark', 'light'].includes(value) ? value : '';
    } catch {
      return '';
    }
  }

  let chosen = stored();
  const current = () => chosen || (system.matches ? 'light' : 'dark');

  function apply() {
    document.documentElement.dataset.theme = current();
    window.dispatchEvent(new Event('themechange'));
  }

  function toggle() {
    chosen = current() === 'dark' ? 'light' : 'dark';
    try {
      window.localStorage.setItem(KEY, chosen);
    } catch {
      // Blocked storage: the choice lasts until the window closes.
    }
    apply();
  }

  system.addEventListener('change', apply);
  apply();
  return { current, toggle };
})();
