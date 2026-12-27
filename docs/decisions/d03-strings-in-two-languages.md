# D3 — Code in English, every string the user reads in English and German

- Decided: 2026-02-14

Everything committed is in English: identifiers, comments, documentation, commit messages, the
changelog. What a user reads in the app exists in English and German, and they choose which.

English in the repository because it is the language every contributor and every tool shares.
The strings are JSON files rather than code, so a translation needs no programming, and
`AEROSYNC_LANG_DIR` lets somebody try one without building the app.

**How.** `languages/<code>.json` holds one file per language. The page uses `data-i18n`
attributes, and the renderer calls `t(key, vars)`. A key a language lacks falls back to
English.

**Obligation.** A change that adds a string adds it to both files in the same commit.
`test/languages.test.js` fails when the keys differ, or when the page uses one that does not
exist. Further languages are welcome; the two here are the ones kept complete.
