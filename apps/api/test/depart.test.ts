/** Une base de production toute neuve : les migrations sont passées, puis « db:seed » tourne à chaque mise en ligne. */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, inject, it } from 'vitest';
import { type Base, ouvrirBase } from '../src/base';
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
  // Aucun lien vers un produit d'exemple.
  const { accueil } = await base.siteSettings.findUniqueOrThrow({ where: { id: 1 } });
  expect(JSON.stringify(accueil)).not.toContain('/produit/');

  await base.category.delete({ where: { slug: 'jupes' } });
  await base.siteSettings.update({ where: { id: 1 }, data: { seuilStock: 5 } });
  expect(preparer()).toContain('Base déjà prête, rien n’a changé : 2 catégories');
  expect(await lignes()).toEqual({ categories: 2, site_settings: 1 });
  expect((await base.siteSettings.findUniqueOrThrow({ where: { id: 1 } })).seuilStock).toBe(5);
});
