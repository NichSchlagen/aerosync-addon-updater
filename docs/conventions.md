# Conventions

A desktop app that installs and updates X-Plane add-ons from X-Updater and iniBuilds, with one
profile per aircraft. Its display name is *AeroSync Addon Updater* (*AeroSync* for short), its
package name `aerosync-addon-updater`, its application id `com.aerosync.addonupdater`.

Everything committed is in English: identifiers, comments, documentation, commit messages.
What the user reads is in English and German, and always both
([D3](decisions/d03-strings-in-two-languages.md)).

This file records what the project has settled on. The mechanics of contributing are in
[CONTRIBUTING.md](../CONTRIBUTING.md), and the reasoning behind individual decisions is in
[decisions/](decisions/).

## Product thesis

One app for all of somebody's add-ons, on Windows and Linux. Pick an aircraft, see exactly
what an update would change, install it, and get the old state back if the update was a
mistake.

Three differentiators. Every design decision is checked against them:

1. **Nothing changes unseen.** A check only makes a plan: which files are written, and which
   are deleted. Nothing in the simulator folder changes before the user has seen the plan and
   started it.
2. **Every file is checked.** What was downloaded is compared with the checksum the service
   gives, and an installation stops at the first one that does not match.
3. **A way back.** Before an installation, the files it touches are copied. One click restores
   the last state.

## Fixed technology decisions

Settled, and re-opened only by a reason that has not already been weighed below.

| Concern | Choice |
| --- | --- |
| Language | JavaScript, CommonJS, no build step ([D4](decisions/d04-plain-javascript.md)) |
| Host | Electron, the version in `package-lock.json` |
| Interface | HTML, CSS and one renderer script, without a framework ([D4](decisions/d04-plain-javascript.md)) |
| Providers | One engine each, on Node's own `fetch`, `crypto` and `zlib` ([D5](decisions/d05-one-engine-per-provider.md)) |
| Storage | JSON files in Electron's `userData` folder, written to a temporary file and renamed (`lib/atomic-file.js`) |
| Credentials | Electron's `safeStorage` |
| Translations | `languages/*.json`, English as the fallback ([D3](decisions/d03-strings-in-two-languages.md)) |
| Tests | `node:test`, a smoke test that starts the page in a hidden window, and a UI test that clicks through it |
| Delivery | AppImage, deb and rpm, a Windows setup and a portable `.exe`, built by `electron-builder` and attached to a GitHub release |
| User documentation | The wiki ([D6](decisions/d06-documentation-in-the-wiki.md)) |
| Licence | MIT ([D1](decisions/d01-mit.md)) |

## Architecture invariants

These are not negotiable. A change that requires breaking one needs a discussion first.

### Plans and installations

1. **`fresh` and `repair` exclude each other.** With `repair`, `since` is always `0` and
   `fresh` is `false`.
2. **A plan belongs to the profile it was made for.** Installing it with another one fails.
3. **One installation at a time** (`activeInstall` in `main.js`). Only the window that started
   it can pause, resume or cancel it.
4. **Deletions come first, then updates.**
5. **The rollback snapshot is made before the first file changes.** Both engines implement
   `getRollbackInfo()` and `rollbackLatestSnapshot()`.
6. **An optional package without its detection marker is ignored, with a warning.** The user can
   choose to install it, and that is a warning too.
7. **The ignore list only removes actions.** It does not change what the rest of the plan says.

### Files and checksums

8. **A path from a server is never used as it came.** It is normalised (`normalizeRelPath`) and
   has to stay inside the product folder.
9. **X-Updater files are checked against their MD5.** If the raw bytes do not match, the
   unpacked ones are tried, because the service sends some files gzipped.
10. **iniBuilds packages are checked twice:** the ZIP against `filesIntegrityHash`, and every
    extracted file against its CRC32. Neither check replaces the other. If the ZIP's hash does
    not match, its contents may still be compared with the plan; that fallback stays.
11. **The iniBuilds manifest is what finds deletions.** A file in the last manifest but not in
    the new ZIP is deleted. The manifests users already have must stay readable.
12. **Reading the ZIP's directory through range requests and downloading the whole ZIP both
    work.** The second is the fallback for the first.
13. **The iniBuilds login has two steps:** Shopify first, then the exchange at
    `/api/v4/login`. The other payloads it tries are fallbacks, not leftovers.

### Data and processes

14. **`rememberAuth = false` never writes a credential to `profiles.json`.**
15. **Without `safeStorage` the app still works.** It then stores credentials as plain text and
    says so in the log.
16. **A credential never reaches the log.**
17. **The renderer has no access to Node.** It reaches the main process through
    `window.aeroApi`, and every handler there checks its input (`assertObject`,
    `assertNonEmptyString`). A change to a channel touches `main.js`, `preload.js` and
    `src/renderer.js` together.
18. **Only `http` and `https` addresses are opened in the browser.**
19. **The menu follows the page.** What is disabled in one is disabled in the other
    (`menu:update-state`, `syncActionButtons()`).
20. **The file list renders at most 600 rows at a time.**

A profile field exists in several places: `lib/profile-store.js` (normalising, saving, the
public shape), `src/index.html`, `src/renderer.js` (`collectProfileFromForm`, `fillForm`, the
check for unsaved changes) and `languages/*.json`. Existing `profiles.json` files stay
readable.

## Layout

```
main.js                 Main process: window, menu, IPC handlers, app update check
preload.js              The bridge the page uses (window.aeroApi)
src/index.html          The page
src/renderer.js         Everything the page does: state, check, install, texts
src/view-model.js       What the page shows, decided without the page
src/theme.js            Dark and light
src/stage.js            The aircraft on the 3D stage
src/dialogs.js          Questions and messages inside the window
src/styles.css          How it looks
src/fonts/              Barlow and Montserrat, with their licences
lib/update-client.js    The X-Updater engine (D5)
lib/inibuilds-client.js The iniBuilds engine (D5)
lib/profile-store.js    Profiles and stored credentials
lib/language-store.js   Loading and checking the language files
lib/atomic-file.js      Writing a file without leaving half of one
lib/kept-files.js       Telling a renamed file from a deleted one
lib/preflight.js        What is checked right before an installation
lib/safe-json.js        Parsing JSON without throwing
lib/logger.js           The log, with credentials redacted
languages/              The strings, one file per language (D3)
scripts/                The smoke test, the UI test and the vulnerability check
test/                   Unit tests, run by node:test
build/icons/            The app icons, all exported from `icon.svg`
docs/                   Conventions and decisions
```

Settled design questions and their reasoning are in [decisions/](decisions/). A proposal one
of them already rules on needs to argue with the record rather than ignore it.

## Scope fence

The line between what this app does and what it does not. It is not tied to a tag: a release
moves things across it rather than retiring it.

**In:** X-Updater and iniBuilds; any number of profiles, with import and export; the channels
release, beta and alpha; a normal update, a full reinstall and a check of every file; a check of
all X-Updater profiles at once; optional packages and an ignore list; pause, resume, cancel; undoing the last installation; a check for
new AeroSync versions; a diagnostics export; Windows and Linux; English and German.

**Out, for now:** macOS, and signed Windows packages. Both need a paid certificate or account.
AeroSync also does not install its own updates: it opens the release page.

**Out for good:** getting around a licence. AeroSync downloads what the user's own account may
download, and nothing else.

## Quality gates

- `make check` is the gate: ESLint, the unit tests, the smoke test, the UI test and an
  unpacked build. CI runs the same, plus `make vuln` over Electron and the runtime dependencies.
- The engines have no automated tests yet. A change to one is tried by hand with a real
  profile, and the pull request says with which provider: a normal update, a full reinstall, a
  check of every file, the ignore list, pause, resume and cancel, and undo.
- A new control is checked while a check or an installation runs, not only at rest.
- Every user-facing string exists in English and German; a test fails on a missing one.
- Errors say what broke and what to do next, and go to the log with the detail.
- Architecture decisions land as a short record in `docs/decisions/`.
