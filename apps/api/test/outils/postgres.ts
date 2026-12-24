/**
 * La base de test, jamais celle de développement.
 * - TEST_DATABASE_URL, si elle existe : un serveur PostgreSQL où l'on peut créer des bases ;
 * - sinon, un PostgreSQL privé, lancé avec les programmes déjà installés sur le PC. Ses fichiers sont dans node_modules/.cache/pg-test.
 * Chaque fichier de test reçoit une copie neuve du modèle, effacée à la fin.
 */
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import type { TestProject } from 'vitest/node';

const MIGRATIONS = fileURLToPath(new URL('../../prisma/migrations', import.meta.url));
const DOSSIER = fileURLToPath(new URL('../../../../node_modules/.cache/pg-test', import.meta.url));

declare module 'vitest' {
  export interface ProvidedContext { serveurPg: string; modelePg: string }
}

/** Exécute du SQL sur une base de test, hors de Prisma Client. */
export async function sql(adresse: string, ...scripts: string[]): Promise<void> {
  const connexion = await new PrismaPg({ connectionString: adresse }).connect();
  try {
    for (const script of scripts) await connexion.executeScript(script);
  } finally {
    await connexion.dispose();
  }
}

async function existe(adresse: string, nom: string): Promise<boolean> {
  const connexion = await new PrismaPg({ connectionString: adresse }).connect();
  try {
    return (await connexion.queryRaw({ sql: 'SELECT 1 FROM pg_database WHERE datname = $1', args: [nom], argTypes: [{ scalarType: 'string', arity: 'scalar' }] })).rows.length > 0;
  } finally {
    await connexion.dispose();
  }
}

export function versBase(serveur: string, nom: string): string {
  const url = new URL(serveur);
  url.pathname = `/${nom}`;
  return url.href;
}

function programmes(): string | null {
  const racines = process.platform === 'win32' ? ['C:/Program Files/PostgreSQL'] : ['/usr/lib/postgresql', '/opt/homebrew/opt'];
  const trouves = racines.filter(existsSync).flatMap((r) => readdirSync(r).map((v) => join(r, v, 'bin')))
    .filter((d) => ['initdb', 'pg_ctl'].every((p) => existsSync(join(d, process.platform === 'win32' ? `${p}.exe` : p))));
  return process.env.PG_BIN ?? trouves.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1) ?? null;
}

const portLibre = () => new Promise<number>((ok, non) => {
  const s = createServer().once('error', non).listen(0, '127.0.0.1', () => {
    const { port } = s.address() as AddressInfo;
    s.close(() => ok(port));
  });
});

async function lancer(): Promise<{ adresse: string; arreter: () => void }> {
  const bin = programmes();
  if (!bin) throw new Error('Aucune base de test : installez PostgreSQL, ou donnez TEST_DATABASE_URL (jamais la base de développement).');
  const ctl = join(bin, 'pg_ctl');
  if (!existsSync(join(DOSSIER, 'PG_VERSION'))) {
    execFileSync(join(bin, 'initdb'), ['-D', DOSSIER, '-U', 'test', '-A', 'trust', '-E', 'UTF8', '--no-locale', '--no-sync'], { stdio: 'ignore' });
  }
  const url = (port: string | number) => `postgresql://test@127.0.0.1:${port}/postgres`;
  // Reste d'un essai interrompu : on reprend le serveur déjà lancé.
  if (spawnSync(ctl, ['-D', DOSSIER, 'status'], { stdio: 'ignore' }).status === 0) {
    const port = readFileSync(join(DOSSIER, 'postmaster.pid'), 'utf8').split('\n')[3]!.trim();
    return { adresse: url(port), arreter: () => {} };
  }
  const port = await portLibre();
  // Petite mémoire et pas d'écriture forcée sur le disque : ces données ne servent qu'aux tests.
  const reglages = `-p ${port} -c listen_addresses=127.0.0.1 -c fsync=off -c synchronous_commit=off -c full_page_writes=off -c shared_buffers=32MB -c max_connections=60`;
  execFileSync(ctl, ['-D', DOSSIER, '-l', join(DOSSIER, 'journal.log'), '-w', '-o', reglages, 'start'], { stdio: 'ignore' });
  return { adresse: url(port), arreter: () => { execFileSync(ctl, ['-D', DOSSIER, '-m', 'fast', '-w', 'stop'], { stdio: 'ignore' }); } };
}

export default async function preparer({ provide }: TestProject): Promise<() => void> {
  const donnee = process.env.TEST_DATABASE_URL;
  if (donnee && donnee === process.env.DATABASE_URL) throw new Error('TEST_DATABASE_URL est la base de développement : choisissez-en une autre.');
  const { adresse, arreter } = donnee ? { adresse: donnee, arreter: () => {} } : await lancer();
  try {
    const scripts = readdirSync(MIGRATIONS, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
      .map((d) => readFileSync(join(MIGRATIONS, d, 'migration.sql'), 'utf8'));
    // Le nom suit le contenu des migrations : le modèle se refait seulement quand elles changent.
    const modele = `gnagnista_modele_${createHash('sha256').update(scripts.join('\n')).digest('hex').slice(0, 12)}`;
    if (!(await existe(adresse, modele))) {
      // Renommé à la fin seulement : un modèle à moitié prêt ne sert jamais.
      const essai = `${modele}_${process.pid}`;
      await sql(adresse, `CREATE DATABASE ${essai}`);
      await sql(versBase(adresse, essai), ...scripts);
      await sql(adresse, `ALTER DATABASE ${essai} RENAME TO ${modele}`);
    }
    provide('serveurPg', adresse);
    provide('modelePg', modele);
  } catch (erreur) {
    arreter();
    throw erreur;
  }
  return arreter;
}
