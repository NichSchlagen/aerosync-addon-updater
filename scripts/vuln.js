'use strict';

// npm counts Electron as a development dependency, but it is most of what ships. This reads
// `npm audit --json` and fails on Electron's own advisories, from moderate up.

const fs = require('node:fs');

function electronAdvisories(report) {
  if (!report.vulnerabilities) {
    throw new Error(`npm audit gave no result: ${JSON.stringify(report)}`);
  }
  return (report.vulnerabilities.electron?.via ?? [])
    .filter((entry) => entry.name === 'electron' && entry.severity !== 'low');
}

if (require.main === module) {
  const found = electronAdvisories(JSON.parse(fs.readFileSync(0, 'utf8')));
  for (const { severity, title, url } of found) {
    console.error(`${severity}: ${title} ${url}`);
  }
  process.exitCode = found.length > 0 ? 1 : 0;
}

module.exports = { electronAdvisories };
