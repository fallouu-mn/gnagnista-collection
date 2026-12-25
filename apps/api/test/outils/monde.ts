/** Un serveur complet sur une base neuve, avec une horloge réglable. */
import type { AddressInfo } from 'node:net';
import { pino } from 'pino';
import { inject } from 'vitest';
import { creerApp } from '../../src/app';
import { ouvrirBase } from '../../src/base';
import { type Contexte, creerContexte, type OptionsContexte } from '../../src/contexte';
import { lireConfig } from '../../src/config';
import type { Prisma } from '../../src/generated/prisma/client';
import { enregistrerCompte } from '../../src/services/connexion';
import { sql, versBase } from './postgres';

export const SITE = 'https://boutique.test';
export const TELEPHONE = 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';

export interface Reponse<T> { statut: number; corps: T; entetes: Headers }
interface Appel { methode?: string; corps?: unknown; jeton?: string; cookie?: string; entetes?: Record<string, string> }

export interface Monde {
  ctx: Contexte;
  base: Contexte['base'];
  url: string;
  nomBase: string;
  /** Lignes du journal, pour vérifier qu'il ne dit rien de personnel. */
  journal: string[];
  horloge: { avancer(ms: number): void; regler(date: Date): void };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- chaque test connaît la forme qu'il attend
  appeler<T = any>(chemin: string, appel?: Appel): Promise<Reponse<T>>;
  fermer(): Promise<void>;
}

let compteur = 0;

export async function creerMonde({ dossierSite, env, ...options }: Partial<OptionsContexte> & { dossierSite?: string; env?: Record<string, string> } = {}): Promise<Monde> {
  const serveurPg = inject('serveurPg');
  const nom = `gnagnista_test_${process.pid}_${Date.now().toString(36)}_${++compteur}`;
  await sql(serveurPg, `CREATE DATABASE ${nom} TEMPLATE ${inject('modelePg')}`);
  const base = ouvrirBase(versBase(serveurPg, nom));

  let decalage = 0;
  const journal: string[] = [];
  const enregistreur = pino({ base: null }, { write: (l: string) => void journal.push(l) });
  const ctx = creerContexte({
    base, journal: enregistreur, config: lireConfig({ NODE_ENV: 'test', SITE_URL: SITE, ...env }), maintenant: () => new Date(Date.now() + decalage), ...options,
  });
  const app = creerApp({ config: ctx.config, journal: enregistreur, contexte: ctx, dossierSite });
  const serveur = await new Promise<ReturnType<typeof app.listen>>((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const url = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;

  return {
    ctx, base, url, nomBase: nom, journal,
    horloge: { avancer: (ms) => { decalage += ms; }, regler: (d) => { decalage = d.getTime() - Date.now(); } },
    async appeler(chemin, { methode = 'GET', corps, jeton, cookie, entetes } = {}) {
      const r = await fetch(url + chemin, {
        method: methode,
        headers: {
          'User-Agent': TELEPHONE, ...(corps !== undefined && { 'Content-Type': 'application/json' }), ...(jeton && { 'X-Jeton': jeton }),
          ...(cookie && { Cookie: cookie }), ...(methode !== 'GET' && { Origin: SITE }), ...entetes,
        },
        body: corps === undefined ? undefined : JSON.stringify(corps),
      });
      const texte = await r.text();
      return { statut: r.status, corps: (r.headers.get('content-type')?.includes('json') ? JSON.parse(texte) : texte), entetes: r.headers };
    },
    async fermer() {
      serveur.closeAllConnections();
      await new Promise((ok) => serveur.close(ok));
      await base.$disconnect();
      await sql(serveurPg, `DROP DATABASE IF EXISTS ${nom} WITH (FORCE)`);
    },
  };
}

export async function creerCategorie(base: Contexte['base'], nom: string, plus: Partial<Prisma.CategoryUncheckedCreateInput> = {}) {
  return base.category.create({ data: { nom, slug: nom.toLowerCase(), ...plus } });
}

interface Article extends Partial<Omit<Prisma.ProductUncheckedCreateInput, 'variantes' | 'medias'>> {
  nom: string; categorieId: string; prix: number;
  /** { M: 2, L: 0 } */
  stocks?: Record<string, number>; couleur?: string; photos?: string[];
}

/** Un article en ligne, avec une photo. Les données sont inventées pour les tests. */
export async function creerArticle(base: Contexte['base'], { stocks = { M: 5 }, couleur = '', photos, ...p }: Article) {
  const slug = p.slug ?? p.nom.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const article = await base.product.create({
    data: {
      statut: 'EN_LIGNE', publieLe: new Date(), ...p, slug,
      medias: { create: (photos ?? [`gnagnista/${slug}`]).map((cloudinaryId, ordre) => ({ cloudinaryId, ordre, alt: p.nom })) },
      variantes: { create: Object.entries(stocks).map(([taille, stock], ordre) => ({ taille, stock, couleur, ordre })) },
    },
    include: { variantes: { orderBy: { ordre: 'asc' } } },
  });
  return { ...article, taille: (t: string) => article.variantes.find((v) => v.taille === t)!.id };
}

export const stockDe = async (base: Contexte['base'], id: string) => (await base.variant.findUniqueOrThrow({ where: { id } })).stock;

export const VENDEUSE = { email: 'vendeuse@exemple.test', motDePasse: 'mot-de-passe-de-test' };

/** Crée le compte, se connecte, et donne de quoi appeler l'admin avec cette session. */
export async function connecter(m: Monde) {
  await enregistrerCompte(m.base, VENDEUSE.email, VENDEUSE.motDePasse);
  const { entetes } = await m.appeler('/api/admin/login', { methode: 'POST', corps: VENDEUSE });
  const cookie = entetes.get('set-cookie')!.split(';')[0]!;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- chaque test connaît la forme qu'il attend
  const admin = <T = any>(methode: string, chemin: string, corps?: unknown) => m.appeler<T>(`/api/admin${chemin}`, { methode, corps, cookie });
  return Object.assign(admin, { cookie });
}
