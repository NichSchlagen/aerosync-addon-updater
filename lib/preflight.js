const path = require('node:path');
const fsp = require('node:fs/promises');

const RESERVE_BYTES = 200 * 1024 * 1024;

const isMissing = (error) => error.code === 'ENOENT' || error.code === 'ENOTDIR';

const realDisk = {
  async sizeOf(file) {
    try {
      return (await fsp.stat(file)).size;
    } catch (error) {
      if (isMissing(error)) {
        return 0;
      }
      throw error;
    }
  },

  // A folder that does not exist yet will be on the volume of its nearest parent.
  async volumeOf(dir) {
    try {
      const [{ dev }, { bavail, bsize }] = await Promise.all([fsp.stat(dir), fsp.statfs(dir)]);
      return { id: dev, free: bavail * bsize };
    } catch (error) {
      if (isMissing(error) && path.dirname(dir) !== dir) {
        return realDisk.volumeOf(path.dirname(dir));
      }
      throw error;
    }
  }
};

function placeName(dir) {
  return process.platform === 'win32' ? path.parse(dir).root.replace(/\\$/, '') : dir;
}

/**
 * Where an installation would run out of space, and how many bytes are missing there.
 *
 * shortcut: a file without a known size counts as 0, and a subfolder that is a link to another
 * disk counts on the disk of the product folder. Look closer once somebody runs into it.
 */
async function findMissingSpace({ productDir, dataDir, tempDir, plan }, disk = realDisk) {
  if (!plan) {
    return [];
  }

  let growth = 0;
  let freed = 0;
  let backup = 0;
  let largestDownload = 0;
  // Only X-Updater has a targetPath: its relativePath starts at the package, not at productDir.
  // A full reinstall can delete a file and write it again. It counts once, as the update that comes last.
  const byTarget = new Map(plan.actions.map((action) => [action.targetPath || path.join(productDir, action.relativePath), action]));
  await Promise.all([...byTarget].map(async ([target, action]) => {
    const current = await disk.sizeOf(target);
    backup += current;
    if (action.type === 'delete') {
      freed += current;
    } else {
      growth += Math.max(0, action.realSize - current);
      largestDownload = Math.max(largestDownload, action.compressedSize + action.realSize);
    }
  }));

  let download = largestDownload;
  if (plan.inibuilds) {
    const loadsPackage = !plan.inibuilds.tempZipPath && plan.actions.some((action) => action.type === 'update');
    download = loadsPackage ? plan.inibuilds.zipSize : 0;
  }

  const volumes = new Map();
  for (const [dir, bytes] of [[productDir, Math.max(0, growth - freed)], [dataDir, backup], [tempDir, download]]) {
    const { id, free } = await disk.volumeOf(dir);
    const volume = volumes.get(id) || { place: placeName(dir), free, needed: 0 };
    volume.needed += bytes;
    volumes.set(id, volume);
  }

  return [...volumes.values()]
    .map(({ place, free, needed }) => ({ place, bytes: needed > 0 ? needed + RESERVE_BYTES - free : 0 }))
    .filter(({ bytes }) => bytes > 0);
}

module.exports = { findMissingSpace };
