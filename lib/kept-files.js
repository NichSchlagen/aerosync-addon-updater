const fs = require('node:fs');
const path = require('node:path');

function isSameFile(first, second) {
  try {
    const a = fs.statSync(first, { bigint: true });
    const b = fs.statSync(second, { bigint: true });
    return a.dev === b.dev && a.ino === b.ino;
  } catch {
    return false;
  }
}

/**
 * A provider renames `Wing.obj` to `wing.obj` by deleting the one and adding the other. Windows
 * has a single file for both names, so deleting the old name would delete the file we keep.
 */
function keptUnderOtherCase(rootDir, keptPaths) {
  const kept = new Map(Array.from(keptPaths, (relPath) => [relPath.toLowerCase(), relPath]));
  return (relPath) => {
    const twin = kept.get(relPath.toLowerCase());
    return twin !== undefined && isSameFile(path.join(rootDir, relPath), path.join(rootDir, twin));
  };
}

module.exports = { keptUnderOtherCase };
