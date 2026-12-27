# D7 — One next step, three tabs, and the whole window

- Decided: 2026-12-27

## Context

The window shows every field, button and table at once. Eight buttons compete, most of them
disabled, and the file list gets what space is left. On a large screen the text stays small
and half the window is empty. Messages use `alert` and `confirm`, which block the page.

## Decision

**One main button names the next step.** It checks, installs, pauses or resumes, depending on
what is going on. Other actions appear beside it only when they can be used.

**The work is split into three tabs:** Update, Settings and Log. Profiles stay in a rail on
the left.

**The window is always filled.** Text and spacing grow with it. Before a check a 3D stage takes
the free space, and with a plan the file list does. Wide windows show the log beside the work
and put the settings in two columns.

**Questions and errors are dialogs inside the page.** Success shows in the page and needs no
click.

**It stays plain HTML, CSS and JavaScript.** Only colours and fonts would have left the clutter
in place. A framework would have added a build step and put working install code at risk.

## Consequences

- `src/renderer.js` keeps its flows and element ids. The update engines, the IPC channels and
  the profile format do not change.
- Sizes are in `rem`. Every screen is checked from 1080×700 to 3440×1440.
- The stage is decoration that shows real progress. Without WebGL2 the app works the same.
- A full reinstall says that it deletes files that are not part of the product, because the
  choice is now more prominent than the old checkbox.

## Where this stands

Built. The page is in `src/`, and `scripts/ui-test.js` checks it at every size.
