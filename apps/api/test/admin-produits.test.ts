import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ErreurContrat, ProduitAdmin, VenteNotee } from '@gnagnista/shared';
import { connecter, creerCategorie, creerMonde, type Monde, stockDe } from './outils/monde';

let m: Monde;
let admin: Awaited<ReturnType<typeof connecter>>;
let robes: string;
beforeAll(async () => {
  m = await creerMonde({ env: { CLOUDINARY_CLOUD_NAME: 'gc', CLOUDINARY_API_KEY: '1', CLOUDINARY_API_SECRET: 's' } });
  admin = await connecter(m);
  robes = (await creerCategorie(m.base, 'Robes')).id;
});
afterAll(() => m.fermer());

const photo = (cloudinaryId: string) => ({ type: 'PHOTO', cloudinaryId, alt: '' });
const taille = (t: string, stock: number, plus: object = {}) => ({ taille: t, couleur: '', codeCouleur: null, stock, ...plus });
/** Une taille déjà en base, telle que la fiche la renvoie : un écart, pas un total. */
const garder = ({ id, taille: t, couleur, codeCouleur }: ProduitAdmin['variantes'][0], changement = 0, plus: object = {}) => ({ id, taille: t, couleur, codeCouleur, changement, ...plus });
const creer = async (plus: object = {}) => {
  const r = await admin<ProduitAdmin>('POST', '/products', { nom: 'Robe Test', categorieId: robes, prix: 10000, medias: [photo('gnagnista/t1')], variantes: [taille('S', 2), taille('M', 4)], statut: 'EN_LIGNE', ...plus });
  expect(r.statut).toBe(201);
  return r.corps;
};
const champs = (r: { statut: number; corps: ErreurContrat }) => [r.statut, Object.keys(r.corps.erreur.champs ?? {})];

describe('créer et modifier', () => {
  it('accepte un brouillon presque vide, et refuse de le publier sans photo ni taille', async () => {
    const { corps: p } = await admin<ProduitAdmin>('POST', '/products', { nom: 'Robe d’Été', categorieId: robes, prix: 5000 });
    expect(p).toMatchObject({ slug: 'robe-d-ete', statut: 'BROUILLON', publieLe: null, medias: [], variantes: [], lies: [] });
    expect(champs(await admin('PATCH', `/products/${p.id}`, { statut: 'EN_LIGNE' }))).toEqual([400, ['medias']]);
    expect(champs(await admin('PATCH', `/products/${p.id}`, { statut: 'EN_LIGNE', medias: [photo('a')] }))).toEqual([400, ['variantes']]);
    // Un refus n'a rien laissé derrière lui.
    expect((await admin<ProduitAdmin>('GET', `/products/${p.id}`)).corps).toEqual(p);
    const ok = await admin<ProduitAdmin>('PATCH', `/products/${p.id}`, { statut: 'EN_LIGNE', medias: [photo('a')], variantes: [taille('Unique', 1)] });
    expect([ok.statut, ok.corps.statut, ok.corps.publieLe]).toEqual([200, 'EN_LIGNE', expect.stringMatching(/Z$/)]);
    expect((await m.appeler('/api/products/robe-d-ete')).statut).toBe(200);
  });
  it('donne un slug libre à deux articles du même nom, même créés ensemble', async () => {
    const r = await Promise.all([1, 2, 3].map(() => creer({ nom: 'Robe Jumelle' })));
    expect(r.map((p) => p.slug).sort()).toEqual(['robe-jumelle', 'robe-jumelle-2', 'robe-jumelle-3']);
  });
  it('signale un nom oublié, une catégorie disparue et une promo trop chère', async () => {
    expect(champs(await admin('POST', '/products', { nom: ' ', categorieId: robes, prix: 1 }))).toEqual([400, ['nom']]);
    expect(champs(await admin('POST', '/products', { nom: 'X', categorieId: 'partie', prix: 1 }))).toEqual([400, ['categorieId']]);
    const p = await creer();
    expect(champs(await admin('PATCH', `/products/${p.id}`, { prixPromo: 10000 }))).toEqual([400, ['prixPromo']]);
    const promo = await admin<ProduitAdmin>('PATCH', `/products/${p.id}`, { prixPromo: 8000, promoFin: '2030-12-31' });
    expect(promo.corps).toMatchObject({ prixPromo: 8000, promoFin: '2030-12-31T23:59:59.999Z' });
    expect(champs(await admin('PATCH', `/products/${p.id}`, { prix: 7000 }))).toEqual([400, ['prixPromo']]);
    expect((await admin<ProduitAdmin>('PATCH', `/products/${p.id}`, { prixPromo: null })).corps).toMatchObject({ prixPromo: null, promoFin: null });
  });
  const refus = (r: { statut: number; corps: ErreurContrat }) => [r.statut, r.corps.erreur.champs];
  const SANS_FIN = [400, { promoFin: 'Choisissez le dernier jour de la promo.' }];
  const PASSEE = [400, { promoFin: 'Choisissez aujourd’hui ou une date à venir.' }];
  const jourDans = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  it('refuse une promo sans dernier jour, ou avec un jour passé, à la création comme à la modification', async () => {
    const neuf = { nom: 'Robe Promo', categorieId: robes, prix: 10000, prixPromo: 8000 };
    expect(refus(await admin('POST', '/products', neuf))).toEqual(SANS_FIN);
    expect(refus(await admin('POST', '/products', { ...neuf, promoFin: jourDans(-1) }))).toEqual(PASSEE);
    expect(await m.base.product.count({ where: { nom: 'Robe Promo' } })).toBe(0);
    const p = await creer();
    expect(refus(await admin('PATCH', `/products/${p.id}`, { prixPromo: 8000 }))).toEqual(SANS_FIN);
    expect(refus(await admin('PATCH', `/products/${p.id}`, { prixPromo: 8000, promoFin: null }))).toEqual(SANS_FIN);
    expect(refus(await admin('PATCH', `/products/${p.id}`, { prixPromo: 8000, promoFin: jourDans(-1) }))).toEqual(PASSEE);
    expect((await admin<ProduitAdmin>('GET', `/products/${p.id}`)).corps).toEqual(p);
    // Aujourd'hui convient, et compte jusqu'au soir.
    const ok = await admin<ProduitAdmin>('PATCH', `/products/${p.id}`, { prixPromo: 8000, promoFin: jourDans(0) });
    expect([ok.statut, ok.corps.promoFin]).toEqual([200, `${jourDans(0)}T23:59:59.999Z`]);
    expect(refus(await admin('PATCH', `/products/${p.id}`, { promoFin: null }))).toEqual(SANS_FIN);
  });
  it('laisse vivre une ancienne promo sans date, et la demande quand la fiche change', async () => {
    const p = await creer();
    await m.base.product.update({ where: { id: p.id }, data: { prixPromo: 8000, promoFin: null } });
    const vue = async () => (await m.appeler<{ prixActif: number }>(`/api/products/${p.slug}`)).corps.prixActif;
    expect(await vue()).toBe(8000);
    // Masquer, remettre en ligne, corriger le stock, déplacer : rien à demander.
    for (const geste of [{ statut: 'MASQUE' }, { statut: 'EN_LIGNE' }, { variantes: p.variantes.map((v) => garder(v, 1)) }, { categorieId: robes }]) {
      expect((await admin<ProduitAdmin>('PATCH', `/products/${p.id}`, geste)).corps).toMatchObject({ prixPromo: 8000, promoFin: null });
    }
    expect(refus(await admin('PATCH', `/products/${p.id}`, { nom: 'Robe Neuve' }))).toEqual(SANS_FIN);
    expect(await vue()).toBe(8000);
    expect((await admin<ProduitAdmin>('PATCH', `/products/${p.id}`, { nom: 'Robe Neuve', promoFin: '2030-01-05' })).corps).toMatchObject({ nom: 'Robe Neuve', prixPromo: 8000, promoFin: '2030-01-05T23:59:59.999Z' });
  });
  it('oublie une promo finie quand la fiche change, sans rien demander', async () => {
    const p = await creer({ prixPromo: 8000, promoFin: '2030-01-05' });
    await m.base.product.update({ where: { id: p.id }, data: { promoFin: new Date(Date.now() - 1000) } });
    // L'ancien prix promo ne bloque plus rien, même un prix plus bas que lui.
    expect((await admin<ProduitAdmin>('PATCH', `/products/${p.id}`, { prix: 7000 })).corps).toMatchObject({ prix: 7000, prixPromo: null, promoFin: null, statut: 'EN_LIGNE' });
  });
  it('ne copie que la promo encore en cours', async () => {
    const p = await creer({ prixPromo: 8000, promoFin: '2030-01-05' });
    const copie = async () => (await admin<ProduitAdmin>('POST', `/products/${p.id}/dupliquer`)).corps;
    expect(await copie()).toMatchObject({ prixPromo: 8000, promoFin: '2030-01-05T23:59:59.999Z' });
    for (const promoFin of [null, new Date(Date.now() - 1000)]) {
      await m.base.product.update({ where: { id: p.id }, data: { promoFin } });
      expect(await copie()).toMatchObject({ prix: 10000, prixPromo: null, promoFin: null });
    }
  });
  it('garde l’identifiant des tailles et des photos qui restent, même échangées', async () => {
    const p = await creer({ medias: [photo('gnagnista/a'), photo('gnagnista/b')] });
    const [s, moyenne] = p.variantes as [ProduitAdmin['variantes'][0], ProduitAdmin['variantes'][0]];
    const r = await admin<ProduitAdmin>('PATCH', `/products/${p.id}`, {
      variantes: [garder(s, 0, { taille: 'M' }), garder(moyenne, 0, { taille: 'S' }), taille('L', 1)], medias: [photo(p.medias[1]!.url), photo('gnagnista/a')],
    });
    expect(r.corps.variantes.map((v) => [v.id === s.id, v.id === moyenne.id, v.taille, v.stock])).toEqual([[true, false, 'M', 2], [false, true, 'S', 4], [false, false, 'L', 1]]);
    // L'adresse renvoyée par le formulaire est redevenue un identifiant.
    expect(r.corps.medias.map((x) => [x.id, x.cloudinaryId])).toEqual([[p.medias[1]!.id, 'gnagnista/b'], [p.medias[0]!.id, 'gnagnista/a']]);
    expect(champs(await admin('PATCH', `/products/${p.id}`, { variantes: [taille('M', 1), taille('M', 2)] }))).toEqual([400, ['variantes']]);
    expect(champs(await admin('PATCH', `/products/${p.id}`, { medias: Array.from({ length: 9 }, (_, i) => photo(`p${i}`)) }))).toEqual([400, ['medias']]);
  });
  it('associe des articles pour « Compléter la tenue », sans lui-même ni un article disparu', async () => {
    const [p, autre] = [await creer(), await creer()];
    expect((await admin<ProduitAdmin>('PATCH', `/products/${p.id}`, { lies: [autre.id, p.id, 'parti', autre.id] })).corps.lies).toEqual([autre.id]);
  });
});

describe('stock dans la fiche', () => {
  const lire = async (id: string) => (await admin<ProduitAdmin>('GET', `/products/${id}`)).corps.variantes.map((v) => [v.taille, v.stock]);
  it('garde une vente faite pendant la saisie', async () => {
    const p = await creer();
    const [s, moyenne] = p.variantes as [ProduitAdmin['variantes'][0], ProduitAdmin['variantes'][0]];
    // La fiche est ouverte avec S = 2 et M = 4 ; une pièce part de chaque taille avant l'enregistrement.
    await admin('POST', `/variants/${s.id}/vendu`);
    await admin('POST', `/variants/${moyenne.id}/vendu`);
    const r = await admin<ProduitAdmin>('PATCH', `/products/${p.id}`, { nom: 'Robe Renommée', variantes: [garder(s), garder(moyenne, 2)] });
    expect([r.corps.nom, r.corps.variantes.map((v) => v.stock)]).toEqual(['Robe Renommée', [1, 5]]);
  });
  it('compte juste quand fiches et ventes arrivent en même temps', async () => {
    const p = await creer({ variantes: [taille('S', 10)] });
    const v = p.variantes[0]!;
    const r = await Promise.all([
      ...[1, 2, 3].map(() => admin('PATCH', `/products/${p.id}`, { variantes: [garder(v, 2)] })),
      ...[1, 2, 3, 4].map(() => admin('POST', `/variants/${v.id}/vendu`)),
    ]);
    expect(r.map((x) => x.statut)).toEqual([...Array(3).fill(200), ...Array(4).fill(201)]);
    expect(await lire(p.id)).toEqual([['S', 12]]);
  });
  it('ne passe jamais sous zéro, et ne change alors rien d’autre', async () => {
    const p = await creer({ variantes: [taille('S', 3), taille('M', 1)] });
    const [s, moyenne] = p.variantes as [ProduitAdmin['variantes'][0], ProduitAdmin['variantes'][0]];
    const trop = await admin('PATCH', `/products/${p.id}`, { nom: 'Jamais', variantes: [garder(s, 5), garder(moyenne, -2)] });
    expect([trop.statut, trop.corps.erreur]).toEqual([409, { code: 'STOCK_INSUFFISANT', message: 'Il reste 1 pièce en taille M. Rechargez la fiche.' }]);
    expect([(await admin('GET', `/products/${p.id}`)).corps.nom, await lire(p.id)]).toEqual(['Robe Test', [['S', 3], ['M', 1]]]);
    const ensemble = await Promise.all([1, 2, 3, 4, 5].map(() => admin('PATCH', `/products/${p.id}`, { variantes: [garder(s, -1), garder(moyenne)] })));
    expect(ensemble.map((x) => x.statut).sort()).toEqual([200, 200, 200, 409, 409]);
    expect(await lire(p.id)).toEqual([['S', 0], ['M', 1]]);
  });
  it('refuse un stock total pour une taille qui existe déjà', async () => {
    const p = await creer({ variantes: [taille('S', 3)] });
    const { id } = p.variantes[0]!;
    expect((await admin('PATCH', `/products/${p.id}`, { variantes: [{ ...taille('S', 9), id }] })).statut).toBe(400);
    expect(champs(await admin('PATCH', `/products/${p.id}`, { variantes: [taille('S', 9)] }))).toEqual([400, ['variantes']]);
    expect(champs(await admin('PATCH', `/products/${p.id}`, { variantes: [garder({ ...p.variantes[0]!, id: 'partie' }, 1)] }))).toEqual([400, ['variantes']]);
    expect(champs(await admin('PATCH', `/products/${p.id}`, { variantes: [garder(p.variantes[0]!, 1), garder(p.variantes[0]!, 1, { taille: 'M' })] }))).toEqual([400, ['variantes']]);
    expect(await lire(p.id)).toEqual([['S', 3]]);
  });
});

describe('corbeille et copie', () => {
  it('met à la corbeille sans prolonger le délai, puis restaure', async () => {
    const p = await creer({ nom: 'Robe Corbeille' });
    expect((await admin('DELETE', `/products/${p.id}`)).statut).toBe(204);
    expect((await m.appeler('/api/products/robe-corbeille')).statut).toBe(404);
    const [un] = [(await admin<ProduitAdmin>('GET', `/products/${p.id}`)).corps];
    expect([un.statut, un.archiveLe]).toEqual(['ARCHIVE', expect.any(String)]);
    m.horloge.avancer(60_000);
    await admin('DELETE', `/products/${p.id}`);
    expect((await admin<ProduitAdmin>('GET', `/products/${p.id}`)).corps.archiveLe).toBe(un.archiveLe);
    expect((await admin<ProduitAdmin>('POST', `/products/${p.id}/restaurer`, {})).corps).toMatchObject({ statut: 'MASQUE', archiveLe: null });
    await admin('DELETE', `/products/${p.id}`);
    expect((await admin<ProduitAdmin>('POST', `/products/${p.id}/restaurer`, { statut: 'EN_LIGNE' })).corps).toMatchObject({ statut: 'EN_LIGNE', publieLe: p.publieLe });
    expect((await admin<ProduitAdmin>('POST', `/products/${p.id}/restaurer`, {})).corps.statut).toBe('EN_LIGNE');
    expect((await admin('DELETE', '/products/inconnu')).statut).toBe(404);
  });
  it('duplique en brouillon, stocks à zéro', async () => {
    const p = await creer({ nom: 'Robe Modèle', description: 'Texte' });
    const { statut, corps: c } = await admin<ProduitAdmin>('POST', `/products/${p.id}/dupliquer`);
    expect([statut, c.nom, c.slug, c.statut, c.publieLe, c.description]).toEqual([201, 'Robe Modèle (copie)', 'robe-modele-copie', 'BROUILLON', null, 'Texte']);
    expect(c.variantes.map((v) => [v.taille, v.stock])).toEqual([['S', 0], ['M', 0]]);
    expect(await stockDe(m.base, p.variantes[0]!.id)).toBe(2);
  });
});

describe('stock et promos', () => {
  it('« Vendu » descend jusqu’à zéro, jamais en dessous, même en touchant très vite', async () => {
    const v = (await creer({ variantes: [taille('S', 3)] })).variantes[0]!;
    const r = await Promise.all([1, 2, 3, 4, 5].map(() => admin('POST', `/variants/${v.id}/vendu`)));
    expect(r.map((x) => x.statut).sort()).toEqual([201, 201, 201, 409, 409]);
    expect(r.filter((x) => x.statut === 201).map((x) => x.corps.stock).sort()).toEqual([0, 1, 2]);
    expect(r.find((x) => x.statut === 409)!.corps.erreur.code).toBe('STOCK_INSUFFISANT');
    // Refusée, une vente ne laisse aucune trace.
    expect(await m.base.directSale.count({ where: { varianteId: v.id } })).toBe(3);
  });
  it('« Vendu » note la vente au prix du moment, et « Annuler » rend la pièce une seule fois', async () => {
    const p = await creer({ nom: 'Robe Vendue', prix: 20000, prixPromo: 15000, promoFin: '2030-01-05', variantes: [taille('S', 3)] });
    const { id } = p.variantes[0]!;
    const promo = await admin<VenteNotee>('POST', `/variants/${id}/vendu`);
    expect([promo.statut, promo.corps]).toEqual([201, { venteId: expect.any(String), prixUnitaire: 15000, stock: 2 }]);
    await admin('PATCH', `/products/${p.id}`, { nom: 'Robe Renommée', prixPromo: null });
    expect((await admin<VenteNotee>('POST', `/variants/${id}/vendu`)).corps).toMatchObject({ prixUnitaire: 20000, stock: 1 });
    // La première garde son nom et son prix.
    expect(await m.base.directSale.findUnique({ where: { id: promo.corps.venteId } })).toMatchObject({ nom: 'Robe Vendue', taille: 'S', promo: true, prixUnitaire: 15000, produitId: p.id });
    const annulations = await Promise.all([1, 2, 3].map(() => admin('DELETE', `/ventes/${promo.corps.venteId}`)));
    expect(annulations.map((x) => x.statut).sort()).toEqual([204, 404, 404]);
    expect(await stockDe(m.base, id)).toBe(2);
  });
  it('corriger le stock ne note aucune vente, et une vente survit à sa taille', async () => {
    const p = await creer({ variantes: [taille('S', 3)] });
    const { id } = p.variantes[0]!;
    await admin('PATCH', `/products/${p.id}`, { variantes: [garder(p.variantes[0]!, -2)] });
    expect(await m.base.directSale.count({ where: { produitId: p.id } })).toBe(0);
    const { venteId } = (await admin<VenteNotee>('POST', `/variants/${id}/vendu`)).corps;
    await admin('PATCH', `/products/${p.id}`, { variantes: [taille('XL', 9)] });
    expect(await m.base.directSale.findUnique({ where: { id: venteId } })).toMatchObject({ varianteId: null, taille: 'S' });
    expect((await admin('DELETE', `/ventes/${venteId}`)).statut).toBe(204);
    expect((await admin('POST', '/variants/partie/vendu')).statut).toBe(404);
  });
  it('n’écrit pas « taille Taille unique » dans l’alerte ni dans l’erreur de stock', async () => {
    const p = await creer({ nom: 'Ensemble Unique', variantes: [taille('Taille unique', 3)] });
    const trop = await admin('PATCH', `/products/${p.id}`, { variantes: [garder(p.variantes[0]!, -4)] });
    expect([trop.statut, trop.corps.erreur.message]).toEqual([409, 'Il reste 3 pièces en taille unique. Rechargez la fiche.']);
    await admin('PATCH', `/products/${p.id}`, { variantes: [garder(p.variantes[0]!, -1)] });
    expect((await m.base.notification.findMany({ where: { produitId: p.id } })).map((a) => a.message)).toEqual(['Plus que 2 : Ensemble Unique, taille unique']);
  });
  it('prévient quand la fiche ou « Vendu » fait descendre le stock au seuil', async () => {
    const p = await creer({ nom: 'Robe Alerte', variantes: [taille('S', 4)] });
    const messages = async () => (await m.base.notification.findMany({ where: { produitId: p.id } })).map((a) => a.message);
    await admin('PATCH', `/products/${p.id}`, { variantes: [garder(p.variantes[0]!, -2)] });
    expect(await messages()).toEqual(['Plus que 2 : Robe Alerte, taille S']);
    await admin('POST', `/variants/${p.variantes[0]!.id}/vendu`);
    expect(await messages()).toEqual(['Dernière pièce : Robe Alerte, taille S']);
    await admin('PATCH', `/products/${p.id}`, { variantes: [taille('XL', 9)] });
    expect(await messages()).toEqual([]);
  });
  it('met plusieurs articles en promo, ou aucun si un seul ne convient pas', async () => {
    const [a, b] = [await creer({ prix: 25000 }), await creer({ prix: 9000 })];
    const refus = await admin('POST', '/promos', { produits: [a.id, b.id], prixPromo: 9500, fin: '2030-01-05' });
    expect([refus.statut, refus.corps.erreur.champs]).toEqual([400, { prixPromo: 'Ne convient pas pour Robe Test.' }]);
    expect((await admin<ProduitAdmin>('GET', `/products/${a.id}`)).corps.prixPromo).toBeNull();
    for (const [fin, message] of [[undefined, 'Choisissez le dernier jour de la promo.'], [null, 'Choisissez le dernier jour de la promo.'], [new Date(Date.now() - 86_400_000).toISOString().slice(0, 10), 'Choisissez aujourd’hui ou une date à venir.']]) {
      const sansDate = await admin('POST', '/promos', { produits: [a.id, b.id], pourcentage: 15, fin });
      expect([sansDate.statut, sansDate.corps.erreur.champs]).toEqual([400, { fin: message }]);
    }
    const r = await admin<{ produits: ProduitAdmin[] }>('POST', '/promos', { produits: [a.id, b.id], pourcentage: 15, fin: '2030-01-05' });
    expect(r.corps.produits.map((p) => [p.id, p.prixPromo, p.promoFin])).toEqual([[a.id, 21250, '2030-01-05T23:59:59.999Z'], [b.id, 7650, '2030-01-05T23:59:59.999Z']]);
    expect((await admin('POST', '/promos', { produits: [a.id, 'parti'], pourcentage: 10, fin: '2030-01-05' })).statut).toBe(404);
  });
});
