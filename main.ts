// Lantern Maze hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (index.html plus ES modules,
// no build step, no network). This program copies game/ and screenshots/ from
// beside this file into the output directory and writes dossier.json there
// with the vendored make.fun library, which is the summary the judge reads.
//
// In the grader the output directory is /output; locally, point
// MAKEFUN_OUTPUT_DIR at a folder to rehearse the hand-in:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Both runs of the program write byte-identical output: the copy is verbatim
// and buildDossier is a pure function of the copied tree.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored so a local run refuses exactly what grading
// would: at most 4 screenshots of 256 KiB, at most 993 entries and 48 MiB
// under game/, paths under game/ at most 1000 bytes, dossier text 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) throw new Error(`main.ts: ${name}/ is missing beside main.ts`);
  cpSync(from, join(outputDir, name), { recursive: true });
}

if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
  throw new Error('main.ts: game/index.html is missing — the game has no front door');
}

mkdirSync(outputDir, { recursive: true });
copyIntoOutput('game');
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) copyIntoOutput('screenshots');

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Lantern Maze handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error('Check screenshots/ holds 3-4 PNG/JPEG images of at most 256 KiB each,');
    console.error('and that game/ stays within 993 files / 48 MiB with game/index.html present.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
