// Emberfall Rescue: the grader entrypoint for this flight game.
// The static game folder and the screenshot folder are copied out whole,
// and the kit dossier library then describes exactly what was copied.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputRoot = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
const gameFrom = join(repoRoot, 'game');
const shotsFrom = join(repoRoot, 'screenshots');
const gameTo = join(outputRoot, 'game');
const shotsTo = join(outputRoot, 'screenshots');
const dossierTo = join(outputRoot, 'dossier.json');

function mustExist(path: string, label: string): void {
  if (!existsSync(path)) {
    throw new Error(`Emberfall Rescue cannot hand in: no ${label} at ${path}`);
  }
}

function replaceTree(source: string, target: string): void {
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true });
}

function deliverEntry(): void {
  mustExist(gameFrom, 'game directory');
  mustExist(shotsFrom, 'screenshots directory');
  mkdirSync(outputRoot, { recursive: true });
  replaceTree(gameFrom, gameTo);
  replaceTree(shotsFrom, shotsTo);
  const dossierBytes = buildDossier(outputRoot, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(dossierTo, dossierBytes);
  console.log(`Emberfall Rescue dossier: ${dossierBytes.byteLength} bytes at ${dossierTo}`);
  console.log(`Rescue game copied into ${gameTo}`);
  console.log(`Flight screenshots copied into ${shotsTo}`);
}

deliverEntry();
