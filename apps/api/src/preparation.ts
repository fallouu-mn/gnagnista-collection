import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import type { Base } from './base';
import type { Journal } from './journal';

/** Le même dossier depuis `src` et depuis `dist`. */
const API = fileURLToPath(new URL('..', import.meta.url));

/** Vrai si toutes les migrations du dépôt sont passées et si les réglages de départ existent. */
async function dejaPrete(base: Base): Promise<boolean> {
  const attendues = readdirSync(`${API}/prisma/migrations`, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  const [table] = await base.$queryRaw<{ la: boolean }[]>`SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS la`;
  if (!table?.la) return false;
  const passees = await base.$queryRaw<{ nom: string }[]>`SELECT migration_name AS nom FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
  return attendues.every((a) => passees.some((p) => p.nom === a)) && (await base.siteSettings.count()) > 0;
}

function lancer(etape: string, arguments_: string[], databaseUrl: string): Promise<void> {
  return new Promise((ok, non) => {
    const enfant = spawn(process.execPath, arguments_, { cwd: API, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, DATABASE_URL: databaseUrl } });
    enfant.once('error', non);
    enfant.once('exit', (code) => { if (code === 0) ok(); else non(new Error(`${etape} : échec, voir les lignes au-dessus.`)); });
  });
}

/**
 * Migrations, puis catégories et réglages de départ, juste avant d'ouvrir le site (PREPARER_BASE=1).
 * Pour l'offre gratuite de Render, qui n'a pas de commande avant déploiement.
 * Le site s'y endort souvent : à chaque réveil, une base déjà prête ne coûte que trois lectures.
 */
export async function preparerBase(base: Base, databaseUrl: string, journal: Journal): Promise<void> {
  if (await dejaPrete(base)) return journal.info('base déjà prête');
  await lancer('Migrations', [createRequire(import.meta.url).resolve('prisma/build/index.js'), 'migrate', 'deploy'], databaseUrl);
  await lancer('Réglages de départ', ['--import', 'tsx', 'prisma/seed.ts'], databaseUrl);
}
