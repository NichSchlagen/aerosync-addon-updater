# D5 — One engine per provider, behind the same steps

- Decided: 2026-02-21

X-Updater and iniBuilds each have their own engine, `lib/update-client.js` and
`lib/inibuilds-client.js`. A profile names its provider, and `main.js` hands the profile to the
matching engine. Both offer the same steps: check, install, pause, resume, cancel, roll back.

The two services have little in common below those steps. X-Updater lists single files with an
MD5 each. iniBuilds hands out one ZIP for the whole product, reached through a Shopify login,
and says nothing about what to delete. A shared engine would be a list of exceptions. Two
engines can change on their own when one service changes, which happens without notice.

What it costs is some code that exists twice, such as the rollback snapshot.

**Obligation.** The interface knows the steps, not the service. A further provider is a third
engine with the same steps, not a branch in one of the two. Each engine keeps the checks its
service allows; [conventions.md](../conventions.md#architecture-invariants) lists them.
