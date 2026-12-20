// SKYWARD — Dawn Patrol: entry hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (index.html plus its ES modules, no
// library, no network request). This program copies game/ and screenshots/ from beside
// this file into the output directory (/output in the grader, MAKEFUN_OUTPUT_DIR
// elsewhere) and writes dossier.json there with buildDossier from the vendored
// make.fun library, so the judge reads the same summary the gate rebuilds.
//
// Run locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text budget, at most 4 screenshots of 256 KiB each, and
// the game/ tree limits that share /output's own entry and byte caps.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Preflight: refuse to hand in a broken entry. The page, the vendored dossier
// library and 3-4 screenshots within the size cap must all be present before
// anything is copied, so a bad local tree fails here with a clear reason
// instead of failing silently in the grader.
function preflight(): { screenshots: string[]; gameBytes: number } {
  const problems: string[] = [];
  if (!existsSync(join(here, 'game', 'index.html'))) problems.push('game/index.html is missing');
  if (!existsSync(join(here, 'vendor', 'makefun-game.ts'))) problems.push('vendor/makefun-game.ts is missing');
  const shotsDir = join(here, 'screenshots');
  const screenshots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort()
    : [];
  if (screenshots.length < 3 || screenshots.length > caps.screenshots.max) {
    problems.push(`screenshots/ holds ${screenshots.length} images, need 3-${caps.screenshots.max}`);
  }
  for (const name of screenshots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > caps.screenshots.max_bytes) {
      problems.push(`screenshots/${name} is ${bytes} bytes, over the ${caps.screenshots.max_bytes} cap`);
    }
  }
  if (problems.length > 0) {
    console.error(`main.ts: preflight failed:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  let gameBytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) gameBytes += statSync(path).size;
    }
  };
  walk(join(here, 'game'));
  return { screenshots, gameBytes };
}

const checked = preflight();

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(
    `SKYWARD dossier written to ${join(out, 'dossier.json')} `
    + `(${checked.screenshots.length} screenshots, game ${checked.gameBytes} bytes, `
    + `dossier ${Buffer.byteLength(dossier)} bytes)`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
