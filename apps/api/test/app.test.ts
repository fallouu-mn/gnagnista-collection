import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import { pino } from 'pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { ErreurContrat } from '@gnagnista/shared';
import { creerApp } from '../src/app';
import { lireConfig } from '../src/config';
import { ErreurApi, gererErreurs } from '../src/erreurs';
import { resumeErreur } from '../src/journal';

const lignes: string[] = [];
const journal = pino({ base: null }, { write: (l: string) => void lignes.push(l) });
let serveur: Server;
let url: string;
let dossier: string;

const ecouter = (app: express.Express) => new Promise<Server>((ok) => { const s = app.listen(0, () => ok(s)); });
const adresse = (s: Server) => `http://127.0.0.1:${(s.address() as AddressInfo).port}`;

beforeAll(async () => {
  dossier = await mkdtemp(join(tmpdir(), 'gnagnista-site-'));
  await mkdir(join(dossier, 'assets'));
  await writeFile(join(dossier, 'index.html'), '<!doctype html><div id="racine"></div>');
  await writeFile(join(dossier, 'assets', 'a-123.js'), 'export {}');
  // Comme Vite : la page, un morceau partagé, et le fichier de départ, déjà dans la page.
  await mkdir(join(dossier, '.vite'));
  await writeFile(join(dossier, '.vite', 'manifest.json'), JSON.stringify({
    'index.html': { file: 'assets/index-1.js', isEntry: true }, '_carte.js': { file: 'assets/carte-1.js', imports: ['index.html'] },
    'src/shop/catalogue/Catalogue.tsx': { file: 'assets/Catalogue-1.js', imports: ['index.html', '_carte.js'] },
    'src/shop/produit/Produit.tsx': { file: 'assets/Produit-1.js', imports: ['_carte.js'] },
  }));
  serveur = await ecouter(creerApp({ config: { siteUrl: 'http://localhost:3000', essai: false, relais: 1 }, journal, dossierSite: dossier }));
  url = adresse(serveur);
});
afterAll(async () => {
  serveur.close();
  await rm(dossier, { recursive: true, force: true });
});

describe('serveur', () => {
  it('répond sur /api/sante, avec les en-têtes de protection', async () => {
    const r = await fetch(`${url}/api/sante`);
    expect([r.status, await r.json()]).toEqual([200, { statut: 'ok' }]);
    expect(r.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(r.headers.get('x-powered-by')).toBeNull();
  });
  it('répond en JSON pour une route inconnue ou un corps illisible', async () => {
    const r = await fetch(`${url}/api/nimporte`);
    expect([r.status, await r.json()]).toEqual([404, { erreur: { code: 'INTROUVABLE', message: 'Cette adresse n’existe pas.' } }]);
    const casse = await fetch(`${url}/api/orders`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oups' });
    expect([casse.status, ((await casse.json()) as ErreurContrat).erreur.code]).toEqual([400, 'REQUETE_ILLISIBLE']);
  });
  it('sert le site pour toute page, mais pas pour un fichier absent', async () => {
    for (const page of ['/', '/boutique', '/produit/robe-awa-leopard', '/admin/produits']) {
      const r = await fetch(url + page);
      expect([r.status, r.headers.get('cache-control')]).toEqual([200, 'no-cache']);
      expect(await r.text()).toContain('id="racine"');
    }
    expect((await fetch(`${url}/photos/absente.jpg`)).status).toBe(404);
    expect((await fetch(`${url}/assets/a-123.js`)).headers.get('cache-control')).toContain('immutable');
  });
  it('annonce les réglages avec la page, sauf dans l’espace vendeuse', async () => {
    const lien = async (page: string) => (await fetch(url + page)).headers.get('link');
    // Le rideau ne se joue que sur l'accueil (partage.test.ts).
    expect(await lien('/boutique')).toMatch(/<\/api\/settings>; rel=preload; as=fetch; crossorigin/);
    expect(await lien('/boutique')).not.toContain('/marque/');
    expect(await lien('/admin')).toBeNull();
    expect(await lien('/admin/produits')).toBeNull();
  });
  it('annonce le code de la page demandée, avec ce qu’il partage, sans le fichier de départ', async () => {
    const code = async (page: string) => [...((await fetch(url + page)).headers.get('link') ?? '').matchAll(/<\/(assets\/[^>]+)>; rel=modulepreload/g)].map((m) => m[1]);
    expect(await code('/boutique')).toEqual(['assets/Catalogue-1.js', 'assets/carte-1.js']);
    expect(await code('/produit/robe-awa')).toEqual(['assets/Produit-1.js', 'assets/carte-1.js']);
    expect(await code('/nimporte')).toEqual([]);
    expect((await fetch(`${url}/.vite/manifest.json`)).status).toBe(404);
  });
  it('connaît les vrais fichiers des pages de la boutique', () => {
    for (const page of ['accueil/Accueil', 'catalogue/Catalogue', 'produit/Produit', 'apropos/APropos', 'conditions/Conditions']) {
      expect(existsSync(new URL(`../../web/src/shop/${page}.tsx`, import.meta.url)), page).toBe(true);
    }
  });
  it('compresse le code du site, sauf pour un navigateur qui ne sait pas le lire', async () => {
    const lire = async (codage: string, chemin = '/assets/a-123.js') => {
      const r = await fetch(url + chemin, { headers: { 'Accept-Encoding': codage } });
      return [r.status, r.headers.get('content-encoding'), r.headers.get('vary'), await r.text()];
    };
    expect(await lire('gzip, deflate, br')).toEqual([200, 'br', 'Accept-Encoding', 'export {}']);
    expect(await lire('gzip')).toEqual([200, 'gzip', 'Accept-Encoding', 'export {}']);
    expect(await lire('identity')).toEqual([200, null, 'Accept-Encoding', 'export {}']);
    expect((await lire('br', '/assets/..%2findex.html'))[1]).toBeNull();
    expect((await lire('br', '/assets/absent.js'))[0]).toBe(404);
  });
  it('ne journalise ni recherche, ni en-tête, ni adresse IP', async () => {
    lignes.length = 0;
    await fetch(`${url}/api/sante?q=Fatou`, { headers: { 'X-Jeton': 'jeton-secret' } });
    await expect.poll(() => lignes.length).toBe(1);
    expect(JSON.parse(lignes[0]!)).toMatchObject({ methode: 'GET', chemin: '/api/sante', statut: 200 });
    expect(lignes[0]).not.toMatch(/Fatou|jeton-secret|127\.0\.0\.1/);
  });
});

describe('erreurs', () => {
  it('suit le format du contrat et cache les détails internes', async () => {
    const app = express();
    app.get('/champ', () => { z.object({ prenom: z.string().min(1, 'Écrivez votre prénom.') }).parse({ prenom: '' }); });
    app.get('/panier', () => { throw new ErreurApi(409, 'PANIER_CHANGE', 'Votre panier a changé.', { suite: { panier: { total: 1 } } }); });
    app.get('/bogue', async () => { throw new Error('détail interne'); });
    app.use(gererErreurs(journal));
    const s = await ecouter(app);
    const lire = async (c: string) => { const r = await fetch(adresse(s) + c); return [r.status, await r.json()]; };
    expect(await lire('/champ')).toEqual([400, { erreur: { code: 'CHAMPS_INVALIDES', message: 'Vérifiez les champs signalés.', champs: { prenom: 'Écrivez votre prénom.' } } }]);
    expect(await lire('/panier')).toEqual([409, { erreur: { code: 'PANIER_CHANGE', message: 'Votre panier a changé.' }, panier: { total: 1 } }]);
    const bogue = await lire('/bogue');
    expect(bogue[0]).toBe(500);
    expect(JSON.stringify(bogue)).not.toContain('détail interne');
    s.close();
  });
  it('ne recopie pas le message d’une erreur de base', () => {
    const e = Object.assign(new Error('prenom: "Fatou"'), { name: 'PrismaClientKnownRequestError', code: 'P2002' });
    const resume = resumeErreur(e);
    expect(resume).toMatchObject({ nom: 'PrismaClientKnownRequestError', code: 'P2002' });
    expect(JSON.stringify(resume)).not.toContain('Fatou');
  });
});

describe('configuration', () => {
  it('traite l’exemple non rempli comme vide', () => {
    expect(lireConfig({ DATABASE_URL: 'postgresql://...', SESSION_SECRET: '' })).toMatchObject({ databaseUrl: undefined, port: 3000 });
  });
  it('prend l’adresse donnée par Render tant que SITE_URL est vide', () => {
    const render = { RENDER_EXTERNAL_URL: 'https://essai.onrender.com' };
    expect(lireConfig({ ...render, SITE_URL: '' }).siteUrl).toBe('https://essai.onrender.com');
    expect(lireConfig({ ...render, SITE_URL: 'https://boutique.test/' }).siteUrl).toBe('https://boutique.test');
    expect(() => lireConfig({ NODE_ENV: 'production', DATABASE_URL: 'postgresql://a/b', SESSION_SECRET: 's'.repeat(32) })).toThrow(/SITE_URL/);
  });
  it('refuse de démarrer en production sans secrets, sans montrer leur valeur', () => {
    expect(() => lireConfig({ NODE_ENV: 'production', SESSION_SECRET: 'trop-court' })).toThrow(/DATABASE_URL.*SESSION_SECRET/);
    expect(() => lireConfig({ NODE_ENV: 'production', SESSION_SECRET: 'trop-court' })).not.toThrow(/trop-court/);
  });
});
