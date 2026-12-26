/** Construit le site, prépare une base neuve avec les données d'exemple, puis lance le serveur comme en production. */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';
import { ouvrirBase } from '../apps/api/src/base';
import { enregistrerCompte } from '../apps/api/src/services/connexion';
import preparer, { sql, versBase } from '../apps/api/test/outils/postgres';
import { ACCES, VENDEUSE } from './acces';

const racine = fileURLToPath(new URL('..', import.meta.url));
const port = process.env.RECETTE_PORT ?? '5190';

async function principal(): Promise<void> {
  const donnees: Record<string, string> = {};
  const arreter = await preparer({ provide: (cle: string, valeur: string) => { donnees[cle] = valeur; } } as unknown as TestProject);
  const nom = `gnagnista_recette_${process.pid}`;
  // Windows redonne les mêmes numéros de processus : une base d'une recette passée peut porter ce nom.
  await sql(donnees.serveurPg!, `DROP DATABASE IF EXISTS ${nom} WITH (FORCE)`);
  await sql(donnees.serveurPg!, `CREATE DATABASE ${nom} TEMPLATE ${donnees.modelePg!}`);
  const databaseUrl = versBase(donnees.serveurPg!, nom);
  if (!/^(127\.0\.0\.1|localhost)$/.test(new URL(databaseUrl).hostname)) throw new Error('La recette ne tourne que sur une base locale.');

  // Tout est posé ici : le .env de la racine, avec la vraie base et les vraies clés, ne sert jamais. « ... » compte comme vide.
  const env = {
    ...process.env, DATABASE_URL: databaseUrl, SITE_URL: `http://localhost:${port}`, PORT: port, SESSION_SECRET: 'recette-'.repeat(5), VITE_MOCK: '',
    CLOUDINARY_CLOUD_NAME: 'essai-recette', CLOUDINARY_API_KEY: 'essai', CLOUDINARY_API_SECRET: 'essai',
    ORANGE_CLIENT_ID: '...', ORANGE_CLIENT_SECRET: '...', ORANGE_CODE_MARCHAND: '...',
  };
  const lancer = (commande: string, plus: Record<string, string> = {}): void => {
    if (spawnSync(commande, { cwd: racine, shell: true, stdio: ['ignore', 'ignore', 'inherit'], env: { ...env, ...plus } }).status !== 0) throw new Error(`échec : ${commande}`);
  };
  if (!process.env.RECETTE_SANS_CONSTRUIRE) lancer('npm run build');
  lancer('npm run db:seed', { NODE_ENV: 'development' });
  const base = ouvrirBase(databaseUrl);
  await enregistrerCompte(base, VENDEUSE.email, VENDEUSE.motDePasse);
  await base.$disconnect();
  mkdirSync(new URL('.', ACCES), { recursive: true });
  writeFileSync(ACCES, JSON.stringify({ databaseUrl }));

  const serveur = spawn(process.execPath, ['--import', './recette/faux-cloudinary.mjs', 'apps/api/dist/serveur.js'], { cwd: racine, stdio: ['ignore', 'ignore', 'inherit'], env: { ...env, NODE_ENV: 'production' } });
  const finir = () => { serveur.kill(); arreter(); process.exit(0); };
  for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, finir);
  serveur.once('exit', (code) => { arreter(); process.exit(code ?? 1); });
}

principal().catch((erreur: unknown) => { console.error(erreur); process.exit(1); });
