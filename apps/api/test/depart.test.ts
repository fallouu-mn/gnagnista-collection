/** Une base de production toute neuve : les migrations sont passées, puis « db:seed » tourne à chaque mise en ligne. */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pino } from 'pino';
import { afterAll, beforeAll, expect, inject, it } from 'vitest';
import { type Base, ouvrirBase } from '../src/base';
import { preparerBase } from '../src/preparation';
import { sql, versBase } from './outils/postgres';

const API = fileURLToPath(new URL('..', import.meta.url));
const nom = `gnagnista_depart_${process.pid}`;
let base: Base;

/** Tout est posé ici : le .env de la racine, avec la vraie base, ne sert jamais. */
const preparer = (): string => execFileSync(process.execPath, ['--import', 'tsx', 'prisma/seed.ts'], {
  cwd: API, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  env: {
    ...process.env, NODE_ENV: 'production', DATABASE_URL: versBase(inject('serveurPg'), nom), SESSION_SECRET: 'depart-'.repeat(6), SITE_URL: 'https://boutique.test',
  },
});
const lignes = async (): Promise<Record<string, number>> => {
  const tables = await base.$queryRaw<{ t: string }[]>`SELECT table_name::text AS t FROM information_schema.tables WHERE table_schema = 'public' AND table_name <> '_prisma_migrations' ORDER BY 1`;
  const comptes = await Promise.all(tables.map(async ({ t }) => [t, Number((await base.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) AS n FROM "${t}"`))[0]!.n)] as const));
  return Object.fromEntries(comptes.filter(([, n]) => n > 0));
};

beforeAll(async () => {
  await sql(inject('serveurPg'), `CREATE DATABASE ${nom} TEMPLATE ${inject('modelePg')}`);
  base = ouvrirBase(versBase(inject('serveurPg'), nom));
});
afterAll(async () => {
  await base.$disconnect();
  await sql(inject('serveurPg'), `DROP DATABASE IF EXISTS ${nom} WITH (FORCE)`);
});

it('contient seulement les catégories et les réglages, et ne revient jamais sur un choix de la vendeuse', { timeout: 90_000 }, async () => {
  expect(preparer()).toContain('Base prête : 3 catégories, 0 produits en ligne, 0 avis publié.');
  expect(await lignes()).toEqual({ categories: 3, site_settings: 1 });
  expect(await base.category.findMany({ orderBy: { ordre: 'asc' }, select: { nom: true, guideTailles: true } }))
    .toEqual(['Ensembles', 'Robes', 'Jupes'].map((n) => ({ nom: n, guideTailles: null })));
  // Aucun lien vers un produit d'exemple. Les vidéos du site se montrent sans être écrites : la vendeuse part d'une liste vide.
  const { accueil } = await base.siteSettings.findUniqueOrThrow({ where: { id: 1 } });
  expect(JSON.stringify(accueil)).not.toContain('/produit/');
  expect(accueil).toMatchObject({ videos: [], aDeux: { visible: true, titre: 'À porter à deux', duos: [] } });

  await base.category.delete({ where: { slug: 'jupes' } });
  await base.siteSettings.update({ where: { id: 1 }, data: { seuilStock: 5 } });
  expect(preparer()).toContain('Base déjà prête, rien n’a changé : 2 catégories');
  expect(await lignes()).toEqual({ categories: 2, site_settings: 1 });
  expect((await base.siteSettings.findUniqueOrThrow({ where: { id: 1 } })).seuilStock).toBe(5);
});

it('PREPARER_BASE : une base sans aucune table est prête avant l’ouverture, et le réveil suivant ne relance rien', { timeout: 90_000 }, async () => {
  const vide = `${nom}_vide`;
  const adresse = versBase(inject('serveurPg'), vide);
  await sql(inject('serveurPg'), `CREATE DATABASE ${vide}`);
  const b = ouvrirBase(adresse);
  const journal: string[] = [];
  const j = pino({ base: null }, { write: (l: string) => void journal.push(l) });
  const avant = { ...process.env };
  try {
    Object.assign(process.env, { NODE_ENV: 'production', SESSION_SECRET: 'depart-'.repeat(6), SITE_URL: 'https://boutique.test' });
    await preparerBase(b, adresse, j);
    expect([await b.category.count(), await b.siteSettings.count(), await b.product.count()]).toEqual([3, 1, 0]);
    expect(journal).toEqual([]);
    await b.category.delete({ where: { slug: 'jupes' } });
    const debut = performance.now();
    await preparerBase(b, adresse, j);
    expect(performance.now() - debut).toBeLessThan(1000);
    expect(journal.join('')).toContain('base déjà prête');
    expect(await b.category.count()).toBe(2);
    // Une migration qui échoue arrête tout : le site ne s'ouvre pas sur une base à moitié prête.
    await b.$executeRaw`DELETE FROM _prisma_migrations WHERE migration_name LIKE '%pieces_retirees'`;
    await expect(preparerBase(b, adresse, j)).rejects.toThrow('Migrations : échec');
  } finally {
    for (const cle of ['NODE_ENV', 'SESSION_SECRET', 'SITE_URL']) { if (avant[cle] === undefined) delete process.env[cle]; else process.env[cle] = avant[cle]; }
    await b.$disconnect();
    await sql(inject('serveurPg'), `DROP DATABASE IF EXISTS ${vide} WITH (FORCE)`);
  }
});

it('PREPARER_BASE : plusieurs serveurs qui démarrent ensemble sur une base vide ne la préparent qu’une fois', { timeout: 120_000 }, async () => {
  const vide = `${nom}_ensemble`;
  const adresse = versBase(inject('serveurPg'), vide);
  await sql(inject('serveurPg'), `CREATE DATABASE ${vide}`);
  const serveurs = Array.from({ length: 3 }, () => ({ b: ouvrirBase(adresse), journal: [] as string[] }));
  const avant = { ...process.env };
  try {
    Object.assign(process.env, { NODE_ENV: 'production', SESSION_SECRET: 'depart-'.repeat(6), SITE_URL: 'https://boutique.test' });
    const fins = await Promise.allSettled(serveurs.map(({ b, journal }) => preparerBase(b, adresse, pino({ base: null }, { write: (l: string) => void journal.push(l) }))));
    expect(fins.map((f) => f.status)).toEqual(['fulfilled', 'fulfilled', 'fulfilled']);
    // Un seul a travaillé : les autres ont attendu, puis trouvé la base prête.
    expect(serveurs.filter(({ journal }) => journal.join('').includes('base déjà prête'))).toHaveLength(2);
    const { b } = serveurs[0]!;
    const passees = await b.$queryRaw<{ nom: string; fois: number }[]>`SELECT migration_name AS nom, count(*)::int AS fois FROM _prisma_migrations GROUP BY 1`;
    expect(passees.length).toBeGreaterThan(0);
    expect(passees.filter((m) => m.fois !== 1)).toEqual([]);
    expect([await b.category.count(), await b.siteSettings.count(), await b.product.count()]).toEqual([3, 1, 0]);
    // Le verrou est rendu : rien ne bloque le démarrage suivant.
    expect(await b.$queryRaw`SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND database = (SELECT oid FROM pg_database WHERE datname = current_database())`).toEqual([]);
  } finally {
    for (const cle of ['NODE_ENV', 'SESSION_SECRET', 'SITE_URL']) { if (avant[cle] === undefined) delete process.env[cle]; else process.env[cle] = avant[cle]; }
    await Promise.all(serveurs.map(({ b }) => b.$disconnect()));
    await sql(inject('serveurPg'), `DROP DATABASE IF EXISTS ${vide} WITH (FORCE)`);
  }
});
