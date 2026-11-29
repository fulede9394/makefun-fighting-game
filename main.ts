// Ember Clash — the hand-in program (Node 22, standard library only).
//
// What it does, in its own words: it gathers this repository's game/ and
// screenshots/ beside this file, mirrors them into the output directory the
// grader hands it (MAKEFUN_OUTPUT_DIR, or /output), and asks the vendored
// make.fun library to write /output/dossier.json from what landed there.
// Before it writes anything it measures the entry against the bounty's caps
// and prints a plain report; a cap it is over ends the run with exit 1 and
// a line saying which cap and by how much, instead of handing in a bad entry.
//
// Run it locally the same way the grader does:
//   MAKEFUN_OUTPUT_DIR=/tmp/fight-out node main.ts

import { cp, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The bounty's caps, as one settings object the checks below read from.
const handInSettings = {
  dossierTextBytes: 163840,
  shotCountMax: 4,
  shotBytesMax: 262144,
  gameEntriesMax: 993,
  gameBytesMax: 50331648,
  gamePathBytesMax: 1000,
  shotLongSideMax: 1280,
  shotShortSideMin: 480,
  indexHtmlBytesMax: 1048576,
};

type CapBreach = { cap: string; found: string; allowed: string };

async function walkEntries(root: string, prefix = ''): Promise<{ rel: string; bytes: number }[]> {
  const found: { rel: string; bytes: number }[] = [];
  const names = await readdir(join(root, prefix), { withFileTypes: true });
  for (const entry of names) {
    const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      found.push(...(await walkEntries(root, rel)));
    } else if (entry.isFile()) {
      const info = await stat(join(root, rel));
      found.push({ rel, bytes: info.size });
    } else {
      throw new Error(`game/${rel}: not a plain file or directory`);
    }
  }
  return found;
}

async function measureEntry(): Promise<CapBreach[]> {
  const breaches: CapBreach[] = [];
  const gameRoot = join(repoRoot, 'game');
  const gameFiles = await walkEntries(gameRoot);
  const gameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
  const dirCount = (await walkEntries(gameRoot)).length;
  void dirCount;
  const entries = gameFiles.length + (await countDirectories(gameRoot));
  if (entries > handInSettings.gameEntriesMax) {
    breaches.push({ cap: 'game entries', found: `${entries}`, allowed: `${handInSettings.gameEntriesMax}` });
  }
  if (gameBytes > handInSettings.gameBytesMax) {
    breaches.push({ cap: 'game bytes', found: `${gameBytes}`, allowed: `${handInSettings.gameBytesMax}` });
  }
  for (const f of gameFiles) {
    if (Buffer.byteLength(f.rel, 'utf8') > handInSettings.gamePathBytesMax) {
      breaches.push({ cap: 'game path bytes', found: `game/${f.rel}`, allowed: `${handInSettings.gamePathBytesMax}` });
    }
  }
  const index = gameFiles.find((f) => f.rel === 'index.html');
  if (!index) {
    breaches.push({ cap: 'game/index.html', found: 'missing', allowed: 'present, at most 1 MiB' });
  } else if (index.bytes > handInSettings.indexHtmlBytesMax) {
    breaches.push({ cap: 'game/index.html bytes', found: `${index.bytes}`, allowed: `${handInSettings.indexHtmlBytesMax}` });
  }
  const shotRoot = join(repoRoot, 'screenshots');
  let shots: { rel: string; bytes: number }[] = [];
  try {
    shots = await walkEntries(shotRoot);
  } catch {
    breaches.push({ cap: 'screenshots', found: 'screenshots/ missing', allowed: '3 or 4 images' });
  }
  const images = shots.filter((s) => !s.rel.startsWith('.'));
  if (images.length < 3 || images.length > handInSettings.shotCountMax) {
    breaches.push({ cap: 'screenshot count', found: `${images.length}`, allowed: `3 to ${handInSettings.shotCountMax}` });
  }
  for (const shot of images) {
    if (shot.bytes > handInSettings.shotBytesMax) {
      breaches.push({ cap: 'screenshot bytes', found: `${shot.rel} is ${shot.bytes} bytes`, allowed: `${handInSettings.shotBytesMax}` });
    }
    const dims = await imageDimensions(join(shotRoot, shot.rel));
    if (dims) {
      const long = Math.max(dims.w, dims.h);
      const short = Math.min(dims.w, dims.h);
      if (long > handInSettings.shotLongSideMax || short < handInSettings.shotShortSideMin) {
        breaches.push({ cap: 'screenshot size', found: `${shot.rel} is ${dims.w}x${dims.h}`, allowed: `long side at most ${handInSettings.shotLongSideMax}, short side at least ${handInSettings.shotShortSideMin}` });
      }
    }
  }
  return breaches;
}

async function countDirectories(root: string, prefix = ''): Promise<number> {
  let total = 0;
  const names = await readdir(join(root, prefix), { withFileTypes: true });
  for (const entry of names) {
    if (!entry.isDirectory()) continue;
    total += 1;
    total += await countDirectories(root, prefix === '' ? entry.name : `${prefix}/${entry.name}`);
  }
  return total;
}

// PNG and JPEG dimensions from the file header alone; null when unreadable.
async function imageDimensions(path: string): Promise<{ w: number; h: number } | null> {
  const { open } = await import('node:fs/promises');
  const handle = await open(path, 'r');
  try {
    const head = Buffer.alloc(32);
    await handle.read(head, 0, 32, 0);
    if (head[0] === 0x89 && head[1] === 0x50) {
      return { w: head.readUInt32BE(16), h: head.readUInt32BE(20) };
    }
    if (head[0] === 0xff && head[1] === 0xd8) {
      let offset = 2;
      const chunk = Buffer.alloc(65536);
      while (offset < 65536) {
        await handle.read(chunk, 0, 65536, offset);
        let i = 0;
        while (i < chunk.length - 9) {
          if (chunk[i] !== 0xff) { i += 1; continue; }
          const marker = chunk[i + 1];
          if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xe0 && marker <= 0xef)) {
            i += 2 + chunk.readUInt16BE(i + 2);
            continue;
          }
          if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
            return { h: chunk.readUInt16BE(i + 5), w: chunk.readUInt16BE(i + 7) };
          }
          break;
        }
        break;
      }
    }
    return null;
  } finally {
    await handle.close();
  }
}

async function mirrorTree(source: string, target: string): Promise<void> {
  await mkdir(dirname(target), { recursive: true });
  await cp(source, target, { recursive: true });
}

// Hand in the entry: mirror game/ and screenshots/ into the output dir and
// write dossier.json. The output directory itself is never removed — the
// grader mounts it, so only its contents are cleared.
async function handIn(): Promise<void> {
  const breaches = await measureEntry();
  if (breaches.length > 0) {
    for (const breach of breaches) {
      console.error(`REFUSED ${breach.cap}: ${breach.found} (allowed ${breach.allowed})`);
    }
    console.error(`Entry refused: ${breaches.length} cap breach(es). Fix the files above and run again.`);
    process.exit(1);
  }
  // The output directory itself is never removed (the grader mounts it);
  // only its previous contents are cleared.
  await mkdir(destination, { recursive: true });
  for (const name of await readdir(destination)) {
    await rm(join(destination, name), { recursive: true, force: true });
  }
  await mirrorTree(join(repoRoot, 'game'), join(destination, 'game'));
  await mirrorTree(join(repoRoot, 'screenshots'), join(destination, 'screenshots'));
  const dossier = buildDossier(destination, {
    text_max_bytes: handInSettings.dossierTextBytes,
    screenshots: { max: handInSettings.shotCountMax, max_bytes: handInSettings.shotBytesMax },
    game_max_files: handInSettings.gameEntriesMax,
    game_max_bytes: handInSettings.gameBytesMax,
    game_path_max_bytes: handInSettings.gamePathBytesMax,
  });
  await writeFile(join(destination, 'dossier.json'), dossier);
  const shots = (await readdir(join(destination, 'screenshots'))).sort();
  console.log(`Handed in Ember Clash to ${destination}`);
  console.log(`  game files mirrored, screenshots: ${shots.join(', ')}`);
  console.log(`  dossier.json written (${dossier.length} bytes)`);
}

await handIn();
