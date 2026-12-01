// EMBERFALL — main.ts
// The entrypoint: copies game/ and screenshots/ from this repository into
// the output directory and writes /output/dossier.json with buildDossier
// from vendor/makefun-game.ts. Standard library only, deterministic — two
// runs write the same bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(name: string): void {
  const src = join(repoRoot, name);
  const dest = join(outDir, name);
  cpSync(src, dest, { recursive: true });
}

// The grader runs this program as an unprivileged user on a read-only
// filesystem where /output itself is a root-owned mount point: the program
// must NEVER remove, rename, recreate or chmod the output directory itself
// (rmSync on it dies with EACCES and the run exits 1). Clear only the
// entries inside it, and create it only if it does not already exist.
if (existsSync(outDir)) {
  if (!statSync(outDir).isDirectory()) {
    throw new Error(`output path ${outDir} exists and is not a directory`);
  }
  // Sorted so the clearing order is deterministic, like the rest of the run.
  for (const entry of readdirSync(outDir).sort()) {
    rmSync(join(outDir, entry), { recursive: true, force: true });
  }
} else {
  mkdirSync(outDir, { recursive: true });
}

copyTree('game');
copyTree('screenshots');

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

// A tiny self-check for the human running it: the dossier is only useful
// when the page it names actually exists.
const index = readFileSync(join(outDir, 'game', 'index.html'), 'utf8');
if (!index.includes('<canvas id="game"')) throw new Error('game/index.html does not hold the EMBERFALL canvas');
console.log(`EMBERFALL: wrote ${outDir} (dossier ${dossier.length} bytes)`);
