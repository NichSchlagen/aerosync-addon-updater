# D4 — Plain JavaScript, no framework and no runtime dependency

- Decided: 2026-02-14

The app is CommonJS, HTML and CSS, run by Electron as it is written. There is no compiler, no
bundler and no UI framework, and `package.json` has no `dependencies`.

The app holds a user's login and writes into their simulator folder. Every package it ships
would run with the same rights, so the shortest list is the safest one. Node has what the
engines need: `fetch`, `crypto` and `zlib`. Without a build step, the code somebody reads in the
repository is the code that runs.

What it costs is that `src/renderer.js` keeps its own state and updates the page by hand, and
that a type error shows only when the code runs.

**Obligation.** Tools go into `devDependencies`. A runtime dependency needs a record that says
why a few lines cannot do its job.
