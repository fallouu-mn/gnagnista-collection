import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { creerArticle, creerCategorie, creerMonde, type Monde, SITE } from './outils/monde';

let m: Monde;
let dossier: string;
beforeAll(async () => {
  dossier = await mkdtemp(join(tmpdir(), 'gnagnista-partage-'));
  await mkdir(join(dossier, 'assets'));
  // La vraie page du site, pour que l'aperçu suive ses changements.
  await writeFile(join(dossier, 'index.html'), await readFile(new URL('../../web/index.html', import.meta.url), 'utf8'));
  m = await creerMonde({ dossierSite: dossier, env: { CLOUDINARY_CLOUD_NAME: 'gc', CLOUDINARY_API_KEY: '1', CLOUDINARY_API_SECRET: 's' } });
  const { id } = await creerCategorie(m.base, 'Robes');
  await creerArticle(m.base, { nom: 'Robe Awa', categorieId: id, prix: 25000, prixPromo: 20000, promoFin: new Date('2090-01-05T23:59:59.999Z'), description: 'Épaules découvertes.', photos: ['gnagnista/awa', '/photos/awa2.jpg'] });
  await creerArticle(m.base, { nom: '</title><script>alert("x")</script> $& \' "', slug: 'piege', categorieId: id, prix: 1000, description: '</script><img src=x onerror=alert(1)>', stocks: { M: 0 } });
  await creerArticle(m.base, { nom: 'Cachée', categorieId: id, prix: 1000, statut: 'MASQUE' });
});
afterAll(async () => {
  await m.fermer();
  await rm(dossier, { recursive: true, force: true });
});

const lire = async (chemin: string) => (await m.appeler<string>(chemin)).corps;
const meta = (page: string, nom: string) => new RegExp(`<meta (?:property|name)="${nom}" content="([^"]*)"`).exec(page)?.[1];
const donnees = (page: string) => JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(page)![1]!);

describe('page d’accueil', () => {
  it('part avec l’affiche de la première vidéo, sans attendre la base ni laisser passer de balise', async () => {
    const annonce = async () => (await m.appeler('/')).entetes.get('link');
    await m.base.siteSettings.upsert({
      where: { id: 1 }, create: { id: 1, accueil: { phrases: [], videos: [{ id: 'gnagnista/v', affiche: '/photos/a"><b>.jpg', lien: null }] } },
      update: { accueil: { phrases: [], videos: [{ id: 'gnagnista/v', affiche: '/photos/a"><b>.jpg', lien: null }] } },
    });
    // La première demande lance la lecture ; les suivantes ont l'affiche.
    expect(await lire('/')).toContain('id="racine"');
    await expect.poll(() => lire('/')).toContain('<img src="/photos/a&quot;&gt;&lt;b&gt;.jpg" alt="" fetchpriority="high" />');
    expect(await annonce()).toMatch(/^<\/marque\//);
    expect(await lire('/boutique')).not.toContain('affiche-avance');
  });
});

describe('aperçu de partage', () => {
  it('annonce la photo et l’article avec la page', async () => {
    const lien = async (slug: string) => (await m.appeler(`/produit/${slug}`)).entetes.get('link');
    expect(await lien('robe-awa')).toMatch(/^<https:\/\/res\.cloudinary\.com\/gc\/image\/upload\/f_auto,q_auto\/gnagnista\/awa>; rel=preload; as=image; fetchpriority=high, <\/api\/products\/robe-awa>; rel=preload; as=fetch; crossorigin, /);
    expect(await lien('inconnue')).not.toContain('/api/products/');
  });
  it('met le titre, le prix et la photo dans la page', async () => {
    const page = await lire('/produit/robe-awa');
    expect(page).toContain('<title>Robe Awa, 20 000 FCFA | Gnagnista Collection</title>');
    expect(meta(page, 'og:title')).toBe('Robe Awa, 20 000 FCFA');
    expect(meta(page, 'og:description')).toBe('En promo : 20 000 FCFA au lieu de 25 000 FCFA (-20 %). Épaules découvertes.');
    expect(meta(page, 'og:image')).toBe('https://res.cloudinary.com/gc/image/upload/c_limit,w_800,q_auto,f_jpg/gnagnista/awa');
    expect(meta(page, 'og:url')).toBe(`${SITE}/produit/robe-awa`);
    expect([page.match(/<title>/g), page.match(/name="description"/g)].map((x) => x!.length)).toEqual([1, 1]);
    expect(page).toContain('<div class="photo-avance"><img src="https://res.cloudinary.com/gc/image/upload/f_auto,q_auto/gnagnista/awa" alt="" fetchpriority="high" /></div>');
    expect(donnees(page)).toMatchObject({
      '@type': 'Product', name: 'Robe Awa', image: [expect.any(String), `${SITE}/photos/awa2.jpg`],
      offers: { price: 20000, priceCurrency: 'XOF', availability: 'https://schema.org/InStock', priceValidUntil: '2090-01-05' },
    });
    // Aucune note inventée.
    expect(page).not.toMatch(/aggregateRating|review/i);
  });
  it('laisse en texte un nom qui contient du HTML', async () => {
    const page = await lire('/produit/piege');
    expect(page).not.toMatch(/<script>alert|<img src=x/);
    expect(page).toContain('<title>&lt;/title&gt;&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; $&amp; &#39; &quot;, 1 000 FCFA');
    // Le rideau, l'aperçu et le site : rien d'autre.
    expect([...page.matchAll(/<script[^>]*>/g)].map((x) => x[0]).sort()).toEqual(['<script src="/rideau.js">', '<script type="application/ld+json">', '<script type="module" src="/src/main.tsx">']);
    expect(donnees(page)).toMatchObject({ name: '</title><script>alert("x")</script> $& \' "', description: '</script><img src=x onerror=alert(1)>', offers: { availability: 'https://schema.org/OutOfStock' } });
  });
  it('répond 404 avec la page du site pour un article masqué ou inconnu', async () => {
    for (const slug of ['cachee', 'inconnu', '%3Cscript%3E']) {
      const r = await m.appeler<string>(`/produit/${slug}`);
      expect([r.statut, r.corps.includes('id="racine"'), r.corps.includes('Cachée')]).toEqual([404, true, false]);
    }
    expect((await m.appeler('/boutique')).statut).toBe(200);
  });
  it('ouvre quand même la page si la base est en panne', async () => {
    await m.base.$executeRawUnsafe('ALTER TABLE "products" RENAME TO "ailleurs"');
    const r = await m.appeler<string>('/produit/robe-awa');
    await m.base.$executeRawUnsafe('ALTER TABLE "ailleurs" RENAME TO "products"');
    expect([r.statut, r.corps.includes('<title>Gnagnista Collection</title>')]).toEqual([200, true]);
  });
});

describe('Google', () => {
  it('donne le plan du site, sans article masqué, et cache l’admin', async () => {
    const plan = await m.appeler<string>('/sitemap.xml');
    expect([plan.statut, plan.entetes.get('content-type')]).toEqual([200, 'application/xml; charset=utf-8']);
    expect([...plan.corps.matchAll(/<loc>(.*?)<\/loc>/g)].map((x) => x[1]!.replace(SITE, '')).sort()).toEqual(['/', '/a-propos', '/boutique', '/conditions', '/produit/piege', '/produit/robe-awa', '/promos']);
    const robots = await lire('/robots.txt');
    expect(robots).toContain('Disallow: /admin');
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });
});
