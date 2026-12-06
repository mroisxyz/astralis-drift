// Kepler Nocturne V4 — make.fun program/v1 entrypoint (Node 22+)
// Copies static game files and 4 deterministic screenshots to /output (or MAKEFUN_OUTPUT_DIR)
// and generates /output/dossier.json using the unmodified vendored makefun-game library.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GAME_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function packageEntry(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(projectRoot, 'game'), join(outputDir, 'game'), { recursive: true });

  const shotsSrc = join(projectRoot, 'screenshots');
  const shotsDst = join(outputDir, 'screenshots');
  mkdirSync(shotsDst, { recursive: true });
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, shotsDst, { recursive: true });
  }

  try {
    const dossierJson = buildDossier(outputDir, GAME_CAPS);
    writeFileSync(join(outputDir, 'dossier.json'), dossierJson);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`Dossier validation failed: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

packageEntry();
