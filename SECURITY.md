# Security Policy

AeroSync holds the logins to somebody's add-on accounts, and it writes and deletes files on
their computer on the word of a server. A bug in it can reach both. Reports are welcome. I
would rather hear about a problem than not.

It is written and maintained by one person in their spare time. The timings below are honest
estimates, not a service level.

## Supported versions

Fixes go into the current release. Older ones get nothing. If you are running something older,
upgrading is the fix. *Check app update* in the app says whether there is a new version.

## Reporting a vulnerability

Please **do not open a public issue.**

Use GitHub's private reporting:
[Security → Report a vulnerability](https://github.com/NichSchlagen/aerosync-addon-updater/security/advisories/new).

That is the only route. It keeps the report, the fix and the advisory in one place, it gives
you a thread that does not depend on my inbox, and it is where a CVE is requested from later.

What helps in a report:

- what an attacker gains, and what access they need before they can start
- something to reproduce it with, with every login, licence key and token replaced
- AeroSync's version, your operating system, and which package you installed

I usually answer within a few days. If two weeks pass with nothing back, the report has gone
astray: open a public issue saying only that you are waiting on a security report, and I
will pick it up.

Fixes are written in private. Reporters are credited on release unless they would rather not
be named. The disclosure timeline is yours to set: if you tell me you are publishing on a
given date, that date holds, fix or no fix.

Anything already known is published as an advisory, so the
[advisory list](https://github.com/NichSchlagen/aerosync-addon-updater/security/advisories) is
worth a look before you write. The release that carries a fix names it in the
[changelog](CHANGELOG.md).

## In scope

- A password, licence key or token that ends up somewhere it should not: in the log, in a
  diagnostics export, or in `profiles.json` although storing it is off
- A server that can make AeroSync write, delete or read outside the product folder, through a
  path, a ZIP entry or a link
- An installation that carries on although a checksum is wrong
- Something in the page that reaches Node or the file system past the checks in the main process
- Anything that lets a server or a file run code on the user's computer

## Out of scope

- Anything that needs write access to the user's account on the computer before it works
- Credentials stored as plain text on a system without a keyring. The app has no better place
  there, and the wiki says so; leave *Store credentials in profile* off on such a system
- What X-Updater, iniBuilds or an add-on do themselves. Report that to them
- The missing signature on the Windows packages, which is known
- Scanner output with no demonstrated impact

## Notes for users

Download AeroSync only from this repository's
[releases](https://github.com/NichSchlagen/aerosync-addon-updater/releases), and compare the file
with `checksums.txt` where the release has one. An exported profile file can hold your logins,
so do not share it. What the app stores, and where, is in the
[wiki](https://github.com/NichSchlagen/aerosync-addon-updater/wiki/Data-and-Security).
