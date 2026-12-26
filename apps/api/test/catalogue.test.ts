import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Categorie, ErreurContrat, PageProduits, ProduitDetail, Reglages } from '@gnagnista/shared';
import { creerArticle, creerCategorie, creerMonde, type Monde } from './outils/monde';

const JOUR = 86_400_000;
let m: Monde;
const noms = async (q: string) => (await m.appeler<PageProduits>(`/api/products${q}`)).corps.produits.map((p) => p.nom);

beforeAll(async () => {
  m = await creerMonde({ env: { CLOUDINARY_CLOUD_NAME: 'gc', CLOUDINARY_API_KEY: '1', CLOUDINARY_API_SECRET: 's' } });
  const { base } = m;
  const guide = [{ taille: 'M', poitrine: '89-94', hanches: '95-100' }];
  const robes = await creerCategorie(base, 'Robes', { ordre: 0, guideTailles: guide });
  const jupes = await creerCategorie(base, 'Jupes', { ordre: 1 });
  await creerCategorie(base, 'Sacs', { ordre: 2 });
  await creerCategorie(base, 'Secret', { ordre: 3, visible: false });
  const ilYA = (jours: number) => new Date(Date.now() - jours * JOUR);

  const awa = await creerArticle(base, {
    nom: 'Robe Awa léopard', categorieId: robes.id, prix: 15000, couleur: 'léopard', stocks: { M: 2, L: 0 }, publieLe: ilYA(1), photos: ['gnagnista/a 1', '/photos/a2.jpg', 'gnagnista/a3'],
  });
  const sira = await creerArticle(base, { nom: 'Robe Sira', categorieId: robes.id, prix: 25000, prixPromo: 20000, promoFin: ilYA(-3), publieLe: ilYA(4), couleur: 'rouge', stocks: { S: 1 } });
  const finie = await creerArticle(base, { nom: 'Jupe Fama', categorieId: jupes.id, prix: 9000, prixPromo: 7000, promoFin: ilYA(1), publieLe: ilYA(2) });
  const masquee = await creerArticle(base, { nom: 'Robe cachée', categorieId: robes.id, prix: 1000, statut: 'MASQUE' });
  await creerArticle(base, { nom: 'Robe brouillon', categorieId: robes.id, prix: 1000, statut: 'BROUILLON' });
  await base.productLink.createMany({ data: [finie, masquee, sira].map((x, ordre) => ({ sourceId: awa.id, cibleId: x.id, ordre })) });
  await base.testimonial.createMany({ data: [{ nom: 'Test publié', message: 'Texte de test.', accord: true, publie: true }, { nom: 'Test caché', message: 'Non.' }] });
});
afterAll(() => m.fermer());

describe('GET /api/products', () => {
  it('montre seulement les articles en ligne, les promos en premier', async () => {
    const r = await m.appeler<PageProduits>('/api/products');
    expect([r.statut, r.corps.total, r.corps.page, r.corps.pages]).toEqual([200, 3, 1, 1]);
    expect(r.corps.produits.map((p) => p.nom)).toEqual(['Robe Sira', 'Robe Awa léopard', 'Jupe Fama']);
    expect(r.corps.produits[0]).toMatchObject({ prix: 25000, prixActif: 20000, pourcentage: 20, stockTotal: 1, seuil: 2, categorie: { nom: 'Robes', slug: 'robes' } });
    expect(r.corps.produits[0]!.promoFin).toMatch(/Z$/);
  });
  it('arrête seule une promo dont la date est passée', async () => {
    const [jupe] = (await m.appeler<PageProduits>('/api/products?q=fama')).corps.produits;
    expect(jupe).toMatchObject({ prixActif: 9000, pourcentage: 0, promoFin: null });
  });
  it('donne au plus deux photos, avec l’adresse d’un fichier du site telle quelle', async () => {
    const [awa] = (await m.appeler<PageProduits>('/api/products?q=awa')).corps.produits;
    expect(awa!.photos.map((p) => p.url)).toEqual(['https://res.cloudinary.com/gc/image/upload/f_auto,q_auto/gnagnista/a%201', '/photos/a2.jpg']);
  });
  it('cherche sans accents, dans le désordre et par couleur', async () => {
    expect(await noms('?q=leopard')).toEqual(['Robe Awa léopard']);
    expect(await noms(`?q=${encodeURIComponent('LÉOPARD robe')}`)).toEqual(['Robe Awa léopard']);
    expect(await noms('?q=rouge')).toEqual(['Robe Sira']);
    expect(await noms('?q=introuvable')).toEqual([]);
  });
  it('filtre par catégorie, taille en stock, couleur, prix du jour et promo', async () => {
    expect(await noms('?categorie=jupes')).toEqual(['Jupe Fama']);
    expect(await noms('?taille=M&categorie=robes')).toEqual(['Robe Awa léopard']);
    expect(await noms('?taille=L')).toEqual([]);
    expect(await noms('?couleur=leopard')).toEqual(['Robe Awa léopard']);
    expect(await noms('?taille=M&couleur=rouge')).toEqual([]);
    expect(await noms('?prixMin=16000&prixMax=20000')).toEqual(['Robe Sira']);
    expect(await noms('?promo=1')).toEqual(['Robe Sira']);
  });
  it('trie, et ignore un filtre illisible', async () => {
    expect(await noms('?tri=nouveautes')).toEqual(['Robe Awa léopard', 'Jupe Fama', 'Robe Sira']);
    expect(await noms('?tri=prix')).toEqual(['Jupe Fama', 'Robe Awa léopard', 'Robe Sira']);
    expect(await noms('?tri=-prix')).toEqual(['Robe Sira', 'Robe Awa léopard', 'Jupe Fama']);
    expect((await m.appeler('/api/products?tri=nimporte&page=-4&prixMin=abc&q=a&q=b')).statut).toBe(200);
  });
  it('garde un article sans aucune pièce, toujours en dernier, jusqu’au retour du stock', async () => {
    const { id } = await m.base.category.findUniqueOrThrow({ where: { slug: 'sacs' } });
    // Le plus récent, le moins cher et en promo : sans la règle, il serait premier dans chaque tri.
    const fini = await creerArticle(m.base, { nom: 'Sac fini', categorieId: id, prix: 900, prixPromo: 500, stocks: { S: 0, M: 0 }, publieLe: new Date() });
    await creerArticle(m.base, { nom: 'Sac plein', categorieId: id, prix: 5000, stocks: { S: 0, M: 1 }, publieLe: new Date(Date.now() - 9 * JOUR) });
    for (const tri of ['promos', 'nouveautes', 'prix']) expect(await noms(`?categorie=sacs&tri=${tri}`)).toEqual(['Sac plein', 'Sac fini']);
    expect(await noms('?promo=1')).toEqual(['Robe Sira', 'Sac fini']);
    const proches = async () => (await m.appeler<ProduitDetail>('/api/products/sac-plein')).corps.proches.map((p) => p.nom);
    expect((await proches()).at(-1)).toBe('Sac fini');
    const { corps } = await m.appeler<ProduitDetail>('/api/products/sac-fini');
    expect([corps.stockTotal, corps.variantes.map((v) => v.stock)]).toEqual([0, [0, 0]]);
    await m.base.variant.update({ where: { id: fini.taille('M') }, data: { stock: 2 } });
    expect(await noms('?categorie=sacs')).toEqual(['Sac fini', 'Sac plein']);
    expect((await proches())[0]).toBe('Sac fini');
    await m.base.product.deleteMany({ where: { categorieId: id } });
  });
  it('coupe en pages de 24', async () => {
    const { id } = await m.base.category.findUniqueOrThrow({ where: { slug: 'sacs' } });
    await m.base.product.createMany({ data: Array.from({ length: 26 }, (_, i) => ({ nom: `Sac ${i}`, slug: `sac-${i}`, prix: 1000 + i, categorieId: id, statut: 'EN_LIGNE' as const })) });
    const page = async (n: number) => (await m.appeler<PageProduits>(`/api/products?categorie=sacs&tri=prix&page=${n}`)).corps;
    const [un, deux, trop] = [await page(1), await page(2), await page(9)];
    expect([un.produits.length, un.total, un.pages, deux.produits.length, trop.page]).toEqual([24, 26, 2, 2, 2]);
    expect(deux.produits[0]!.nom).toBe('Sac 24');
    await m.base.product.deleteMany({ where: { categorieId: id } });
  });
});

describe('GET /api/products/:slug', () => {
  it('donne tout le détail, sans article masqué dans la tenue', async () => {
    const { statut, corps: p } = await m.appeler<ProduitDetail>('/api/products/robe-awa-leopard');
    expect(statut).toBe(200);
    expect(p.photos).toHaveLength(3);
    expect(p.variantes.map((v) => [v.taille, v.couleur, v.stock])).toEqual([['M', 'léopard', 2], ['L', 'léopard', 0]]);
    expect(Object.keys(p.variantes[0]!).sort()).toEqual(['codeCouleur', 'couleur', 'id', 'stock', 'taille']);
    expect(p.guideTailles).toEqual([{ taille: 'M', poitrine: '89-94', hanches: '95-100' }]);
    expect(p.tenue.map((x) => x.nom)).toEqual(['Jupe Fama', 'Robe Sira']);
    expect(p.proches.map((x) => x.nom)).toEqual(['Robe Sira', 'Jupe Fama']);
  });
  it('répond 404 pour un article masqué ou inconnu', async () => {
    for (const slug of ['robe-cachee', 'nimporte']) {
      const r = await m.appeler<ErreurContrat>(`/api/products/${slug}`);
      expect([r.statut, r.corps.erreur]).toEqual([404, { code: 'INTROUVABLE', message: 'Cet article n’est plus en vente.' }]);
    }
  });
});

describe('catégories, réglages et avis', () => {
  it('compte les articles en ligne et cache une catégorie invisible', async () => {
    const { categories } = (await m.appeler<{ categories: Categorie[] }>('/api/categories')).corps;
    expect(categories.map((c) => [c.nom, c.nombre])).toEqual([['Robes', 2], ['Jupes', 1], ['Sacs', 0]]);
  });
  it('montre l’image choisie par la vendeuse, jamais la photo d’un article', async () => {
    const images = async () => (await m.appeler<{ categories: Categorie[] }>('/api/categories')).corps.categories.map((c) => c.image);
    // Robes et Jupes ont des articles avec photo.
    expect(await images()).toEqual([null, null, null]);
    await m.base.category.update({ where: { slug: 'sacs' }, data: { imageId: 'gnagnista/sac 1' } });
    expect(await images()).toEqual([null, null, expect.stringContaining('gnagnista/sac%201')]);
    await m.base.category.update({ where: { slug: 'sacs' }, data: { imageId: null } });
    expect(await images()).toEqual([null, null, null]);
  });
  it('ne laisse sortir aucun réglage de paiement', async () => {
    const vide = await m.appeler<Reglages>('/api/settings');
    expect(vide.corps).toMatchObject({ whatsapp: '221783655983', retrait: null, accueil: { phrases: [] }, apropos: { photo: null, nom: '' } });
    await m.base.siteSettings.update({ where: { id: 1 }, data: {
      lienWave: 'https://pay.wave.com/m/abc', numeroPaiement: '221770000000', beneficiaire: 'Nom Secret',
      apropos: { ville: 'Thiaroye', retrait: 'Oui', photo: 'gnagnista/moi' }, accueil: { videos: [{ id: 'gnagnista/v1', affiche: '/photos/p1.jpg', lien: null }], phrases: ['Bonjour'] },
    } });
    const r = await m.appeler<Reglages>('/api/settings');
    expect(JSON.stringify(r.corps)).not.toMatch(/wave|770000000|Nom Secret/);
    expect(r.corps).toMatchObject({ retrait: { ville: 'Thiaroye' }, accueil: { videos: [{ id: 'https://res.cloudinary.com/gc/video/upload/f_auto,q_auto/gnagnista/v1', affiche: '/photos/p1.jpg' }] } });
    expect(r.corps.apropos.photo).toContain('/image/upload/');
  });
  it('montre les vidéos du site tant que la vendeuse n’en a pas, sans jamais mener à un article absent', async () => {
    const videos = async () => (await m.appeler<Reglages>('/api/settings')).corps.accueil.videos;
    const poser = (accueil: object) => m.base.siteSettings.upsert({ where: { id: 1 }, create: { id: 1, accueil }, update: { accueil } });
    const duSite = [1, 2, 3].map((n) => ({ id: `/videos/v${n}.mp4`, affiche: `/photos/p${n}.jpg`, lien: '/boutique' }));
    // La robe Awa existe dans cette base, pas les deux ensembles.
    const avecAwa = duSite.map((v, i) => (i ? v : { ...v, lien: '/produit/robe-awa-leopard' }));
    // Une base sans réglages, une ligne vierge, puis une liste vidée.
    await m.base.siteSettings.deleteMany();
    expect(await videos()).toEqual(avecAwa);
    for (const accueil of [{}, { videos: [], phrases: [] }]) {
      await poser(accueil);
      expect(await videos()).toEqual(avecAwa);
    }
    const awa = { where: { slug: 'robe-awa-leopard' } };
    await m.base.product.update({ ...awa, data: { statut: 'MASQUE' } });
    expect(await videos()).toEqual(duSite);
    await m.base.product.update({ ...awa, data: { statut: 'EN_LIGNE' } });
    // Une seule vidéo de la vendeuse suffit : celles du site s'effacent.
    await poser({ videos: [{ id: '/videos/sienne.mp4', affiche: '/photos/p1.jpg', lien: '/produit/partie' }], phrases: [] });
    expect(await videos()).toEqual([{ id: '/videos/sienne.mp4', affiche: '/photos/p1.jpg', lien: '/boutique' }]);
  });
  it('donne seulement les avis publiés', async () => {
    const r = await m.appeler('/api/testimonials');
    expect(r.corps.avis).toEqual([{ id: expect.any(String), nom: 'Test publié', message: 'Texte de test.' }]);
  });
});
