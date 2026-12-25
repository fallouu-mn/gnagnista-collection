import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { CommandeCreee, ErreurContrat, PanierCorrige } from '@gnagnista/shared';
import { creerArticle, creerCategorie, creerMonde, type Monde, SITE, stockDe } from './outils/monde';

type Refus = ErreurContrat & { panier: PanierCorrige };
let m: Monde;
let robe: Awaited<ReturnType<typeof creerArticle>>;
let sira: typeof robe;

beforeAll(async () => {
  m = await creerMonde();
  const { id } = await creerCategorie(m.base, 'Robes');
  robe = await creerArticle(m.base, { nom: 'Robe Awa', categorieId: id, prix: 15000, couleur: 'bordeaux', stocks: { M: 3, S: 1, L: 0 } });
  sira = await creerArticle(m.base, { nom: 'Ensemble Sira', categorieId: id, prix: 15000, prixPromo: 12000, couleur: 'blanc', stocks: { S: 5 } });
});
afterAll(() => m.fermer());
// Une heure plus tard, la limite de commandes repart de zéro.
beforeEach(() => m.horloge.avancer(3_700_000));

const panier = (plus: object = {}) => ({
  mode: 'LIVRAISON', prenom: 'Cliente test', telephone: '77 123 45 67', quartier: 'Quartier test', paiement: null, totalVu: 39000,
  lignes: [{ varianteId: robe.taille('M'), quantite: 1 }, { varianteId: sira.taille('S'), quantite: 2 }], ...plus,
});
const commander = <T = CommandeCreee>(corps: object, entetes?: Record<string, string>) => m.appeler<T>('/api/orders', { methode: 'POST', corps, entetes });

describe('POST /api/orders', () => {
  it('crée la commande, le message WhatsApp exact et l’alerte, sans toucher au stock', async () => {
    const r = await commander(panier());
    expect(r.statut).toBe(201);
    expect(r.corps).toMatchObject({ reference: 'GNA-0001', total: 39000, paiement: null });
    expect(Buffer.from(r.corps.jeton, 'base64url')).toHaveLength(32);
    const lien = new URL(r.corps.whatsappUrl!);
    expect(lien.origin + lien.pathname).toBe('https://wa.me/221783655983');
    expect(lien.searchParams.get('text')).toBe([
      'Bonjour Gnagnista Collection, je souhaite commander :', '*Commande GNA-0001*',
      `1. Robe Awa, taille M, bordeaux\n   1 x 15 000 = 15 000 FCFA\n   ${SITE}/produit/robe-awa`,
      `2. Ensemble Sira, taille S, blanc (promo)\n   2 x 12 000 = 24 000 FCFA\n   ${SITE}/produit/ensemble-sira`,
      '*Total : 39 000 FCFA* (hors livraison)', 'Prénom : Cliente test\nTéléphone : +221 77 123 45 67\nLivraison à : Quartier test',
    ].join('\n\n'));
    const c = await m.base.order.findUniqueOrThrow({ where: { numero: 1 }, include: { alertes: true } });
    expect([c.statut, c.telephone, c.quartier, c.alertes[0]?.type, c.alertes[0]?.message]).toEqual(['NOUVELLE', '+221771234567', 'Quartier test', 'COMMANDE', 'Nouvelle commande GNA-0001 : 3 articles, 39 000 FCFA']);
    expect(await stockDe(m.base, robe.taille('M'))).toBe(3);
  });
  it('ne garde que l’empreinte du jeton, et n’écrit rien de personnel dans le journal', async () => {
    m.journal.length = 0;
    const { corps } = await commander(panier());
    const [c] = await m.base.order.findMany({ orderBy: { numero: 'desc' }, take: 1 });
    expect(c!.jeton).not.toBe(corps.jeton);
    await expect.poll(() => m.journal.length).toBe(1);
    expect(m.journal[0]).not.toMatch(new RegExp(`Cliente|Quartier|771234567|77 123|127\\.0\\.0|${corps.jeton}`));
  });
  it('ignore un prix modifié dans le navigateur', async () => {
    const triche = { ...panier({ totalVu: 3 }), total: 3, lignes: [{ varianteId: robe.taille('M'), quantite: 1, prixUnitaire: 1, prix: 1 }] };
    const refuse = await commander<Refus>(triche);
    expect([refuse.statut, refuse.corps.erreur.code, refuse.corps.panier.total]).toEqual([409, 'PANIER_CHANGE', 15000]);
    const accepte = await commander({ ...triche, totalVu: 15000 });
    expect([accepte.statut, accepte.corps.total]).toEqual([201, 15000]);
    const [ligne] = await m.base.orderItem.findMany({ orderBy: { id: 'desc' }, take: 1 });
    expect(ligne!.prixUnitaire).toBe(15000);
  });
  it('refuse un article « Sold out », même payé par Wave, puis l’accepte dès que du stock revient', async () => {
    const { categorieId } = await m.base.product.findUniqueOrThrow({ where: { id: robe.id } });
    const fini = await creerArticle(m.base, { nom: 'Robe finie', categorieId, prix: 9000, stocks: { M: 0 } });
    const avant = await m.base.order.count();
    const corps = panier({ totalVu: 9000, lignes: [{ varianteId: fini.taille('M'), quantite: 1 }] });
    for (const paiement of [null, 'WAVE']) {
      const refus = await commander<Refus>({ ...corps, paiement });
      expect([refus.statut, refus.corps.erreur.code, refus.corps.panier.lignes[0]!.stock]).toEqual([409, 'STOCK_INSUFFISANT', 0]);
    }
    expect(await m.base.order.count()).toBe(avant);
    await m.base.variant.update({ where: { id: fini.taille('M') }, data: { stock: 1 } });
    expect((await commander(corps)).statut).toBe(201);
  });
  it('répond 409 avec le panier corrigé quand un prix change ou qu’un article part', async () => {
    const avant = await m.base.order.count();
    await m.base.product.update({ where: { id: robe.id }, data: { prix: 16000 } });
    const prix = await commander<Refus>(panier());
    await m.base.product.update({ where: { id: robe.id }, data: { prix: 15000, statut: 'MASQUE' } });
    const parti = await commander<Refus>(panier());
    await m.base.product.update({ where: { id: robe.id }, data: { statut: 'EN_LIGNE' } });
    expect([prix.statut, prix.corps.erreur.code, prix.corps.panier.total]).toEqual([409, 'PANIER_CHANGE', 40000]);
    expect(prix.corps.panier.lignes[0]).toEqual({
      varianteId: robe.taille('M'), slug: 'robe-awa', nom: 'Robe Awa', taille: 'M', couleur: 'bordeaux', photo: expect.stringContaining('gnagnista/robe-awa'),
      prixUnitaire: 16000, promo: false, quantite: 1, stock: 3,
    });
    expect([parti.corps.erreur.code, parti.corps.panier.lignes.map((l) => l.nom), parti.corps.panier.total]).toEqual(['PANIER_CHANGE', ['Ensemble Sira'], 24000]);
    expect(await m.base.order.count()).toBe(avant);
  });
  it('refuse une taille qui manque, même si elle est demandée en deux lignes', async () => {
    const deux = { varianteId: robe.taille('S'), quantite: 1 };
    const r = await commander<Refus>(panier({ lignes: [deux, deux], totalVu: 30000 }));
    expect([r.statut, r.corps.erreur]).toEqual([409, { code: 'STOCK_INSUFFISANT', message: 'Il ne reste qu’une pièce de Robe Awa en taille S.' }]);
    expect(r.corps.panier).toMatchObject({ total: 15000, lignes: [{ quantite: 1, stock: 1 }] });
    const vide = await commander<Refus>(panier({ lignes: [{ varianteId: robe.taille('L'), quantite: 1 }], totalVu: 15000 }));
    expect([vide.corps.erreur.message, vide.corps.panier.lignes[0]!.stock]).toEqual(['Robe Awa n’est plus disponible en taille L.', 0]);
  });
  it('signale chaque champ oublié', async () => {
    const r = await commander<ErreurContrat>(panier({ prenom: ' ', telephone: '77 12', quartier: '' }));
    expect([r.statut, r.corps.erreur.champs]).toEqual([400, { prenom: 'Écrivez votre prénom.', telephone: expect.stringMatching(/^Écrivez les 9 chiffres de votre mobile/), quartier: 'Écrivez votre quartier, ou votre ville.' }]);
  });
  it('accepte le retrait sur place seulement s’il est proposé, sans quartier', async () => {
    const corps = panier({ mode: 'RETRAIT', quartier: undefined });
    expect((await commander<ErreurContrat>(corps)).corps.erreur.champs).toHaveProperty('mode');
    await m.base.siteSettings.update({ where: { id: 1 }, data: { apropos: { ville: 'Thiaroye', retrait: 'Oui' } } });
    const r = await commander(corps);
    expect(new URL(r.corps.whatsappUrl!).searchParams.get('text')).toContain('Retrait sur place, à Thiaroye');
  });
  it('limite à 10 commandes par heure et par appareil, sans compter les refus', async () => {
    const entetes = { 'User-Agent': 'Mozilla/5.0 (appareil du test de limite)' };
    const corps = panier({ lignes: [{ varianteId: robe.taille('M'), quantite: 1 }], totalVu: 15000 });
    expect((await commander({ ...corps, totalVu: 1 }, entetes)).statut).toBe(409);
    for (let i = 0; i < 10; i++) expect((await commander(corps, entetes)).statut).toBe(201);
    const trop = await commander<ErreurContrat>(corps, entetes);
    expect([trop.statut, trop.corps.erreur.code, Number(trop.entetes.get('retry-after')) > 0]).toEqual([429, 'TROP_DE_DEMANDES', true]);
    expect((await commander(corps)).statut).toBe(201);
    m.horloge.avancer(3_700_000);
    expect((await commander(corps, entetes)).statut).toBe(201);
  });
});
