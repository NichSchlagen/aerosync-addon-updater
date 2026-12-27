# Contributing to AeroSync

Thanks for considering it. This is a one-person side project, so a pull request may wait a
while.

Open an issue before a large change. Small fixes, translations and documentation need no
preamble. Security issues go to [SECURITY.md](SECURITY.md), not to the issue tracker.

## Set up

You need Node.js 22 and `make`.

```console
$ make deps
$ npm start
```

`make` alone lists every task. [AGENTS.md](AGENTS.md) names the important files and the rules
the code relies on.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/), in English. One commit does one
thing, and its message is one line unless one line cannot explain it.

```
feat(ui): show the remaining time during an installation
fix(inibuilds): keep pause working while a package downloads
```

The scope is the module the change lives in: `ui` for `src/`, `main` for the main process,
`update` for X-Updater, `inibuilds`, `profiles`, `i18n`, `smoke`, `ci` or `build`.

Every commit carries a sign-off line, which `git commit -s` adds. It means you agree to the
[Developer Certificate of Origin 1.1](https://developercertificate.org/): you wrote the change,
or you have the right to submit it under the project's licence.

## The changelog

A commit that changes what a user can notice writes its own line under `## [Unreleased]` in
[CHANGELOG.md](CHANGELOG.md), in the reader's words. A breaking change also gets a line under
`### Upgrading`. A refactor or a test needs no entry.

## Texts and translations

Every text in the app is in `languages/en.json` and `languages/de.json`, and both change in the
same commit. A new language is one more file with the same keys.

## Decisions

A change to how the app is put together gets a short record in `docs/decisions/` first, as its
own commit. It says what was decided and why.

## Before you open a pull request

```console
$ make check
```

That is the gate, and CI runs the same one. The update engines have no automated tests, so say
in the pull request what you tried by hand, with which provider.

## Releasing

1. Move the entries under `## [Unreleased]` to a section for the new version, with the date.
2. Set the version with `npm version X.Y.Z --no-git-tag-version`.
3. Commit as `chore(release): X.Y.Z`.
4. Tag it with `git tag -s vX.Y.Z -m "vX.Y.Z"` and push the commit and the tag.

Then bring the [wiki](https://github.com/NichSchlagen/aerosync-addon-updater/wiki) up to the new version.

The tag builds the AppImage, deb, rpm, Windows setup and Windows portable, and publishes them
with the version's section of the changelog as the text. The app shows that text to users when
it finds the update.

Versions follow [Semantic Versioning](https://semver.org).
