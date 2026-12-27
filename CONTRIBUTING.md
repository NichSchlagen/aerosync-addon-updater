# Contributing to AeroSync

Thanks for considering it. This is a one-person side project, so a pull request may sit for
a week or two before I get to it. That is not disinterest.

This document covers the mechanics. The design conventions live in
[docs/conventions.md](docs/conventions.md), and the reasoning behind them in
[docs/decisions/](docs/decisions/). How people are expected to treat each other is in
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Before a large change

Open an issue first. The architecture has a number of deliberate
[invariants](docs/conventions.md#architecture-invariants), and a patch that crosses one of
them is one I will ask you to rework, however good the code is. A short discussion
beforehand saves us both the trouble.

Small fixes, tests, translations and documentation improvements need no preamble.

## Developer Certificate of Origin

Every commit carries a sign-off line:

```
Signed-off-by: Jane Doe <jane@example.com>
```

`git commit -s` adds it. The line means you agree to the
[Developer Certificate of Origin 1.1](https://developercertificate.org/): you wrote the
contribution, or you have the right to submit it under the project's licence.

There is no CLA and no copyright assignment ([D2](docs/decisions/d02-dco-not-cla.md)). You
keep your copyright, and your contribution is licensed under MIT like the rest of the
project.

## On AI assistance

Parts of this repository were written with an AI assistant. The
[README](README.md#how-this-is-written) says which parts and why. Use one on your own patch
if you like; what I review is the code, not where it came from. If it wrote a substantial
part, saying so in the pull request is welcome and changes nothing about how the patch is
read.

The sign-off is unaffected either way. The DCO asks whether you have the right to submit the
contribution under this licence, which is a question about you rather than about which tools
were open while you worked.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/). One commit does one thing.

```
feat(ui): show the remaining time during an installation
fix(inibuilds): keep pause working while a package downloads
docs(decisions): record why each provider has its own engine
test(languages): cover a key only one language has
```

The scope is the module the change lives in: `ui` for `src/`, `main` for the main process and
the bridge, `update` for the X-Updater engine, `inibuilds`, `profiles` or `languages`. What is
not a module goes under `docs`, `ci` or `deps`.

## The changelog

`CHANGELOG.md` is part of a change rather than paperwork after it. A commit that alters what
somebody using the app can observe writes its own line into `## [Unreleased]`, in the same
commit, in the shape already there: Keep a Changelog headings, phrased from the user's side
rather than from the diff's. The app shows this text when it finds an update.

A change that somebody has to act on, or one that makes a saved profile behave differently,
earns a line under `### Upgrading`, first in the release's section.

What earns nothing: a refactor nobody can observe from outside, and a test-only change.

If it is unclear whether a change earns a line, or which heading it belongs under, say so in
the pull request rather than guessing.

## Translations

Every string a user reads exists in English and German
([D3](docs/decisions/d03-strings-in-two-languages.md)), in `languages/en.json` and
`languages/de.json`, and both change in the same commit as the code that uses them.

A further language is one more file with the same keys. Start the app with
`AEROSYNC_LANG_DIR` set to a folder with your copy to try it out.

## The wiki

How to use the app is described in the
[wiki](https://github.com/NichSchlagen/aerosync-addon-updater/wiki)
([D6](docs/decisions/d06-documentation-in-the-wiki.md)). A pull request cannot change it, so
name the pages your change makes wrong. They are updated with the release.

## Before opening a pull request

```console
$ make check
```

That is the gate: ESLint, the unit tests, a click through the app in a hidden window, and an
unpacked build. CI runs the same checks, split across parallel jobs, and adds `make vuln`.
`make help` lists every target.

`make deps` installs the dependencies, and `make run` starts the app from the source tree. The
Node version CI uses is pinned in [.github/workflows/ci.yml](.github/workflows/ci.yml).

The engines have no automated tests, so a change to one also needs a try with a real profile.
[Quality gates](docs/conventions.md#quality-gates) says what to try.

## Code expectations

- **No new runtime dependency** without a record that says why
  ([D4](docs/decisions/d04-plain-javascript.md)).
- **Logic that decides something is testable without a window.** It lives in a module that does
  not need Electron and has `node:test` tests in `test/`. An edge case gets its own test.
- **Errors say what broke and what to do next**, and the detail goes to the log.
- **What comes from a server or from the page is checked** before it becomes a path, an address
  or a file.
- **Shortcuts are announced.** A comment with a reason is fine; a silent placeholder is not.

## Decision records

A change to how the app is put together gets a short record in
[docs/decisions/](docs/decisions/) first, numbered sequentially and shaped like the ones
already there. Keep it under a page. The point is to record why, so the next person does not
re-litigate it from scratch, and the index in that directory says how a record is meant to
age.

## Releasing

For the maintainer. Versions follow [Semantic Versioning](https://semver.org).

1. Move the entries under `## [Unreleased]` to a section for the new version, with the date.
2. Set the version with `npm version X.Y.Z --no-git-tag-version`.
3. Commit as `chore(release): X.Y.Z`, tag it with `git tag -s vX.Y.Z -m vX.Y.Z`, and push both.
4. Bring the wiki up to the new version.

The tag runs all of CI, builds every package, and publishes them with the version's section of
the changelog.

## Reporting bugs

Include AeroSync's version, your operating system, the provider, and the file from *Actions →
Export Diagnostics…*. What you expected and what happened is worth more than a guess at why.

Security issues go to [SECURITY.md](SECURITY.md), not to the issue tracker.
