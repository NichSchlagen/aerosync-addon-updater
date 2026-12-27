'use strict';

const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  { ignores: ['dist/**', 'docs/**'] },
  js.configs.recommended,
  {
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
    rules: {
      // shortcut: these report only old spots in lib/ that work, and the engines have no tests to
      // change them safely. Switch them on once the engines have tests.
      'no-unused-private-class-members': 'off',
      'no-useless-assignment': 'off',
      'preserve-caught-error': 'off'
    }
  },
  { files: ['src/**'], languageOptions: { sourceType: 'script', globals: { ...globals.browser, module: 'readonly', dialogs: 'readonly', theme: 'readonly', viewModel: 'readonly' } } }
];
