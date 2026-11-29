// Emberfall — a best-survival-game entry (Node 22, standard library only). The game is
// this directory's game/ folder: plain static files a desktop browser loads offline
// (game/index.html and its ES modules, no library and no network request). This program
// hands it in: it copies game/ and screenshots/ from beside this file to /output and
// writes /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: game/ holds at most 993 files and directories and 48 MiB in
// all, every path under it at most 1,000 bytes, and screenshots/ at most 4 images of at
// most 256 KiB each. The dossier text is capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(checkEntry(out, caps));
  process.exitCode = 1;
}

/**
 * A plain-language report of what this entry breaks, for a local run: the game tree's
 * size and file count, the screenshots' count and sizes, and index.html's presence.
 */
function checkEntry(dir: string, caps: DossierCaps): string {
  const lines: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  let indexBytes = -1;
  const stack: string[] = [gameDir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      entries += 1;
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(path);
      } else if (entry.isFile()) {
        const size = lstatSync(path).size;
        bytes += size;
        if (path === join(gameDir, 'index.html')) indexBytes = size;
      } else {
        lines.push(`game/${path.slice(gameDir.length + 1)} is not a plain file`);
      }
    }
  }
  if (indexBytes < 0) lines.push('game/index.html is missing');
  else if (indexBytes > 1048576) lines.push(`game/index.html is ${indexBytes} bytes (max 1,048,576)`);
  if (entries > caps.game_max_files!) lines.push(`game/ has ${entries} files and directories (max ${caps.game_max_files})`);
  if (bytes > caps.game_max_bytes!) lines.push(`game/ comes to ${bytes} bytes (max ${caps.game_max_bytes})`);
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    lines.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) lines.push(`screenshots/ holds ${shots.length} images (needs 3 or 4)`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > 262144) lines.push(`screenshots/${name} is ${size} bytes (max 262,144)`);
    }
  }
  return lines.length > 0 ? lines.map((line) => `  ${line}`).join('\n') : '  (nothing else looks wrong — see buildDossier’s message above)';
}
