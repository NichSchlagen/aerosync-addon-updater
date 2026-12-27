<div align="center">

# AeroSync Addon Updater

**Install and update your X-Plane add-ons from X-Updater and iniBuilds, all in one place.**

[![CI](https://github.com/NichSchlagen/aerosync-addon-updater/actions/workflows/ci.yml/badge.svg)](https://github.com/NichSchlagen/aerosync-addon-updater/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

</div>

---

AeroSync is a desktop app for Windows and Linux. Each aircraft gets a profile with its folder,
its channel and its login. From then on you check for updates, see what would change, and
install it. It is a side project, written by one person, and not connected to X-Updater,
iniBuilds or Laminar Research.

> **iniBuilds aircraft cannot be updated at the moment.** iniBuilds has changed its sign-in, and
> AeroSync cannot sign in any more. Please use iniManager for them. X-Updater is not affected.

The interface is in English and German. Versions are semantic, and the
[changelog](CHANGELOG.md) says what each release moved.

## What it does

**You see the update before it happens.** A check compares your folder with the current version
and lists every file that would be written or deleted. Nothing changes until you press Install.

**Every file is checked.** What was downloaded is compared with the checksum the service gives,
and the installation stops if one does not match. A repair run does the same for the files you
already have and replaces the damaged ones.

**A way back.** AeroSync copies the files an installation touches before it starts. *Roll back*
restores the state before the last one, for each profile.

**Two services, one app.** X-Updater add-ons load only the files that changed. iniBuilds add-ons
come as one package, and AeroSync finds your products and their activation keys through your
account.

Also here: a check of all X-Updater aircraft at once; the developer's changelog before you
install; the channels release, beta and alpha; optional packages; an ignore list for files you
changed yourself; pause, resume and cancel; import and export of profiles; a check for new
AeroSync versions.

## What it does not do

**It does not replace a licence.** AeroSync downloads what your own account may download, and
nothing else.

**It does not update itself.** *Check app update* looks for a new version and opens its download
page.

Everything else it does not do yet is on the scope fence in
[docs/conventions.md](docs/conventions.md#scope-fence).

## Getting started

Download the file for your system from the
[latest release](https://github.com/NichSchlagen/aerosync-addon-updater/releases/latest):

| System | File |
| --- | --- |
| Windows | `-setup.exe` to install it, `-portable.exe` to run it without installing |
| Linux | `.AppImage`, `.deb` or `.rpm` |

The Windows files are not signed, so Windows may warn before the first start. I do not test
them myself. If something is wrong with one, please
[open an issue](https://github.com/NichSchlagen/aerosync-addon-updater/issues) with the file
from *Actions → Export Diagnostics…*.

Then create a profile, pick the service and the folder, and press *Check updates*. The
[wiki](https://github.com/NichSchlagen/aerosync-addon-updater/wiki/Getting-Started) goes through
it step by step.

## Building

Needs Node 22 or newer, npm and `make`.

```console
$ git clone https://github.com/NichSchlagen/aerosync-addon-updater
$ cd aerosync-addon-updater
$ make deps
$ make run
```

```console
$ make check     # the gate: ESLint, tests, a click through the app, an unpacked build
$ make help      # all targets
```

The packages go to `dist/`. Each is built on the system it is for:

```console
$ npm run build:linux    # AppImage, deb and rpm; the rpm needs rpmbuild
$ npm run build:win      # setup and portable
```

## Documentation

| Document | What it covers |
| --- | --- |
| [Wiki](https://github.com/NichSchlagen/aerosync-addon-updater/wiki) | How to use the app, troubleshooting, what it stores, how the engines work |
| [Conventions](docs/conventions.md) | Product thesis, architecture invariants, layout, scope fence |
| [Decisions](docs/decisions/) | Every settled question, one record each, and the reasoning |
| [Changelog](CHANGELOG.md) | What each release moved |

## How this is written

Parts of this repository were written with an AI assistant, and I would rather say so than
let you work it out. Not all of it. The direction is mine, so is every call recorded in
[docs/decisions/](docs/decisions/), and so is what goes in and what stays out. What I hand
over is the writing: some of the code and much of the documentation are drafted by it. I read
what comes back, and the checks are what keep it honest: a linter, tests that keep both
languages complete, and a start and a build of the app, on every push. The two update engines
have no automated tests yet, so those I try by hand.

Two reasons. I am one person doing this in my spare time, and it saves an enormous amount of
it. And it gets me to a working answer on things I would otherwise have spent a fortnight
fighting through, which is time I would rather put into the parts that are actually hard to
get right.

That is settled, and not an invitation to argue about it. If it puts you off, fair enough,
though the issue tracker is not the place to tell me. If the app is useful to you anyway, you
are very welcome here.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Contributions are certified with a `Signed-off-by`
line ([DCO](https://developercertificate.org/)); there is no CLA. Translations into further
languages are very welcome.

Security issues: please follow [SECURITY.md](SECURITY.md) rather than opening a public issue.

## License

[MIT](LICENSE). Why is in [D1](docs/decisions/d01-mit.md).
