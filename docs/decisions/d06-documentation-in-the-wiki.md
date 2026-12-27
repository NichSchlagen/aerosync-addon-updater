# D6 — The user documentation is in the wiki

- Decided: 2026-12-27

How to use the app, what it stores, how the engines work and what is known about the iniBuilds
API is in the [wiki](https://github.com/NichSchlagen/aerosync-addon-updater/wiki). The
repository keeps what a contributor needs: the README, CONTRIBUTING.md,
[conventions.md](../conventions.md), and these records.

People read about the app they have installed, and that is the last release. The files in
`docs/` described `main`, which can be weeks ahead of it.

What it costs is that the wiki is a repository of its own. A pull request cannot change it, and
nothing checks that it was updated.

**Obligation.** A change that makes a page wrong names the page in the pull request. The pages
are updated with the release. `docs/user-guide.md` stays as a link, because the Help menu of
2.1.3 and older opens that address.
