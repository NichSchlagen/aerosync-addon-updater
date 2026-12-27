# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Up to 2.1.3 this is a summary. The linked release notes have the details.

## [Unreleased]

### Added

- *Check all* checks every aircraft in one go, and the profile list shows where an update waits. Select an aircraft to see its plan at once. iniBuilds aircraft are left out.
- The plan shows the version of an X-Updater update, and *What is new?* opens the developer's changelog before you install.
- AeroSync checks the free disk space before an installation, including the backup, and does not start one that will not fit.
- AeroSync warns before an installation or a rollback while X-Plane is running.

### Fixed

- *Roll back* also restores files that belong to an add-on package in a subfolder of the aircraft. Until now they stayed on the new version. Backups made before this fix still miss them.
- When you change the folder of an aircraft after a check, AeroSync asks for a new check. Until now *Install* still wrote to the old folder, and *Roll back* could not undo that.

## [3.0.0] - 2026-12-27

### Upgrading

- The interface is new, and the controls you know have moved. Your profiles and settings are kept.
- *Fresh Install* is now *Reinstall everything*, and *Repair* is now *Check and repair everything*. Both are in the *Update* tab. After an installation, or when you select another profile, the choice goes back to the normal update.
- The profile fields are in the *Settings* tab, and the ignore list is called *Leave alone* there.

### Changed

- AeroSync runs on Electron 45.8, up from 41.5.
- A new interface: profiles on the left, and tabs for the update, the settings and the log. It uses the whole window at every size, and a wide window shows the log beside the work.
- A 3D stage shows the aircraft. During an installation it is built from nose to tail with the real progress.
- One main button always names the next step, and three choices replace the *Fresh Install* and *Repair* checkboxes. The full reinstall now says that it deletes files that are not part of the product.
- The file list marks finished files, and the warnings are shown beside it.
- A new logo.
- A dark and a light theme. AeroSync follows the system until you pick one in the rail.
- AeroSync asks before unsaved settings are lost.
- Questions and messages appear inside the window instead of in system message boxes.
- iniBuilds has changed its sign-in, so AeroSync cannot check or update iniBuilds aircraft at the moment. It now says so and points to iniManager instead of showing the server's error page.
- The documentation moved from `docs/` to the [wiki](https://github.com/NichSchlagen/aerosync-addon-updater/wiki), and *Help > User Guide* opens it there.
- Releases come with `checksums.txt`, so a download can be checked.

### Fixed

- An update no longer deletes a file whose name only changed between upper and lower case. On Windows both names are the same file, so the aircraft lost it. If files are missing after an earlier update, *Check and repair everything* brings them back.

### Security

- The new Electron fixes several vulnerabilities in 41.5, some of them of high severity.

## [2.1.3] - 2026-05-02

### Security

- Updated Electron to 41.5.0 and fixed a high-severity vulnerability in the build tools.
  [Release notes](https://github.com/NichSchlagen/aerosync-addon-updater/releases/tag/v2.1.3)

## [2.1.2] - 2026-04-08

### Security

- Updated dependencies to fix audit findings in the build tools.
  [Release notes](https://github.com/NichSchlagen/aerosync-addon-updater/releases/tag/v2.1.2)

## [2.1.1] - 2026-03-03

### Fixed

- Release packages build reliably again. [Release notes](https://github.com/NichSchlagen/aerosync-addon-updater/releases/tag/v2.1.1)

## [2.1.0] - 2026-03-03

### Added

- The installation shows its speed and the remaining time.
- The app shows the release notes when it finds a new version.
  [Release notes](https://github.com/NichSchlagen/aerosync-addon-updater/releases/tag/v2.1.0)

## [2.0.3] - 2026-03-01

### Fixed

- The app icon appears in Linux desktop menus, including KDE.
  [Release notes](https://github.com/NichSchlagen/aerosync-addon-updater/releases/tag/v2.0.3)

## [2.0.2] - 2026-02-22

### Changed

- Fields that iniBuilds does not use are hidden for iniBuilds profiles.

### Fixed

- Download progress no longer floods the log. [Release notes](https://github.com/NichSchlagen/aerosync-addon-updater/releases/tag/v2.0.2)

## [2.0.1] - 2026-02-22

### Fixed

- Pause, resume and cancel work while an iniBuilds package is downloading.
- iniBuilds updates delete files that are no longer part of the product.
- The file count in the summary includes deleted files.
  [Release notes](https://github.com/NichSchlagen/aerosync-addon-updater/releases/tag/v2.0.1)

## [2.0.0] - 2026-02-21

### Added

- iniBuilds products can be checked, installed and rolled back.
  [Release notes](https://github.com/NichSchlagen/aerosync-addon-updater/releases/tag/v2.0.0)

## [1.5.0] - 2026-02-19

### Added

- The last installation can be rolled back.

## [1.4.0] - 2026-02-17

### Added

- The file list has search, a filter by action, and pages.
- Profiles can be imported and exported, and diagnostics can be exported.

[Unreleased]: https://github.com/NichSchlagen/aerosync-addon-updater/compare/v3.0.0...HEAD
[3.0.0]: https://github.com/NichSchlagen/aerosync-addon-updater/compare/v2.1.3...v3.0.0
[2.1.3]: https://github.com/NichSchlagen/aerosync-addon-updater/compare/v2.1.2...v2.1.3
[2.1.2]: https://github.com/NichSchlagen/aerosync-addon-updater/compare/v2.1.1...v2.1.2
[2.1.1]: https://github.com/NichSchlagen/aerosync-addon-updater/compare/v2.1.0...v2.1.1
[2.1.0]: https://github.com/NichSchlagen/aerosync-addon-updater/compare/v2.0.3...v2.1.0
[2.0.3]: https://github.com/NichSchlagen/aerosync-addon-updater/compare/v2.0.2...v2.0.3
[2.0.2]: https://github.com/NichSchlagen/aerosync-addon-updater/compare/v2.0.1...v2.0.2
[2.0.1]: https://github.com/NichSchlagen/aerosync-addon-updater/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/NichSchlagen/aerosync-addon-updater/compare/v1.5.0...v2.0.0
[1.5.0]: https://github.com/NichSchlagen/aerosync-addon-updater/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/NichSchlagen/aerosync-addon-updater/compare/v1.3.0...v1.4.0
