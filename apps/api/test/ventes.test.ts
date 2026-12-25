import { randomUUID } from 'node:crypto';
import type { ProduitAdmin, Statut, VenteNotee, Ventes } from '@gnagnista/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { connecter, creerArticle, creerCategorie, creerMonde, type Monde } from './outils/monde';

let m: Monde;
let admin: Awaited<ReturnType<typeof connecter>>;
let robe: Awaited<ReturnType<typeof creerArticle>>;
beforeAll(async () => {
  m = await creerMonde();
  admin = await connecter(m);
  const { id: categorieId } = await creerCategorie(m.base, 'Robes');
  robe = await creerArticle(m.base, { nom: 'Robe', categorieId, prix: 15000, stocks: { M: 500 } });
});
afterAll(() => m.fermer());
beforeEach(async () => {
  await m.base.order.deleteMany();
  await m.base.directSale.deleteMany();
});

const DEBUT = new Date('2026-12-15T10:00:00Z');
/** La session de la vendeuse suit l'horloge : on ne recule jamais avant la connexion. */
const le = (jour: string) => m.horloge.regler(new Date(Math.max(Date.parse(jour), DEBUT.getTime())));
const commande = (quantite: number, paiement: 'WAVE' | 'ORANGE_MONEY' | null = null) => m.base.order.create({
  data: {
    jeton: randomUUID(), prenom: 'Test', mode: 'RETRAIT', paiement, total: 15000 * quantite, creeLe: m.ctx.maintenant(), modifieLe: m.ctx.maintenant(),
    lignes: { create: [{ varianteId: robe.taille('M'), nom: 'Robe', taille: 'M', prixUnitaire: 15000, quantite }] },
  },
});
const passer = async (id: string, ...statuts: Statut[]) => { for (const statut of statuts) expect((await admin('POST', `/orders/${id}/statut`, { statut })).statut).toBe(200); };
const lire = async (periode: string) => (await admin<Ventes>('GET', `/ventes?periode=${periode}`)).corps;
const totaux = async () => [(await lire('jour')).total, (await lire('semaine')).total, (await lire('mois')).total, (await lire('mois-precedent')).total];

describe('ventes', () => {
  it('compte les commandes confirmées et livrées, à la date de confirmation, avec les ventes hors du site à part', async () => {
    le('2026-12-30T09:00:00Z');
    const [attente, wave, orange, libre] = [await commande(9), await commande(2, 'WAVE'), await commande(1, 'ORANGE_MONEY'), await commande(1)];
    expect(attente.confirmeeLe).toBeNull();
    // Livrée le lendemain, elle reste une vente du 30.
    await passer(wave.id, 'CONFIRMEE');
    le('2026-12-31T23:59:00Z');
    await passer(wave.id, 'LIVREE');
    await passer(orange.id, 'CONFIRMEE');
    le('2027-01-01T00:00:30Z');
    await passer(libre.id, 'CONFIRMEE');
    const vendu = (await admin<VenteNotee>('POST', `/variants/${robe.taille('M')}/vendu`)).corps;
    expect(await totaux()).toEqual([30000, 75000, 30000, 45000]);
    expect(await lire('semaine')).toMatchObject({
      debut: '2026-12-26', fin: '2027-01-01', pieces: 5,
      site: { total: 60000, commandes: 3, pieces: 4, moyens: { WAVE: { total: 30000, commandes: 1 }, ORANGE_MONEY: { total: 15000, commandes: 1 }, AUTRE: { total: 15000, commandes: 1 } } },
      horsSite: { total: 15000, pieces: 1, ventes: [{ id: vendu.venteId, nom: 'Robe', taille: 'M', couleur: '', promo: false, prixUnitaire: 15000, creeLe: expect.any(String) }] },
      articles: [{ produitId: robe.id, nom: 'Robe', pieces: 5, total: 75000 }],
    });
    // Une annulation sort du total de son jour, même un mois plus tard ; une vente annulée aussi.
    await passer(orange.id, 'ANNULEE');
    await admin('DELETE', `/ventes/${vendu.venteId}`);
    expect(await totaux()).toEqual([15000, 45000, 15000, 30000]);
    // Une période inconnue donne aujourd'hui.
    expect((await lire('toujours')).periode).toBe('jour');
  });
  it('annuler puis « Annuler » garde la date ; rouverte plus tard, la commande prend celle de sa nouvelle confirmation', async () => {
    le('2026-12-20T10:00:00Z');
    const c = await commande(1);
    await passer(c.id, 'CONFIRMEE');
    const date = async () => (await m.base.order.findUniqueOrThrow({ where: { id: c.id } })).confirmeeLe?.toISOString().slice(0, 10) ?? null;
    le('2026-12-22T10:00:00Z');
    await passer(c.id, 'ANNULEE', 'NOUVELLE', 'CONFIRMEE');
    expect(await date()).toBe('2026-12-20');
    await passer(c.id, 'ANNULEE');
    le('2026-12-24T10:00:00Z');
    await passer(c.id, 'NOUVELLE');
    expect(await date()).toBeNull();
    await passer(c.id, 'CONFIRMEE');
    expect(await date()).toBe('2026-12-24');
    await passer(c.id, 'ANNULEE', 'NOUVELLE');
    // Rouverte tout de suite, mais confirmée une semaine après : c'est une nouvelle vente.
    le('2026-12-31T10:00:00Z');
    await passer(c.id, 'CONFIRMEE');
    expect(await date()).toBe('2026-12-31');
  });
  it('garde les ventes d’un article changé ou effacé', async () => {
    le('2027-01-05T10:00:00Z');
    const { id: categorieId } = await creerCategorie(m.base, 'Jupes');
    const jupe = await creerArticle(m.base, { nom: 'Jupe', categorieId, prix: 8000, stocks: { S: 5 } });
    await admin('POST', `/variants/${jupe.taille('S')}/vendu`);
    await admin<ProduitAdmin>('PATCH', `/products/${jupe.id}`, { prix: 9000 });
    await m.base.product.delete({ where: { id: jupe.id } });
    expect(await lire('jour')).toMatchObject({ total: 8000, articles: [{ produitId: null, nom: 'Jupe', pieces: 1, total: 8000 }] });
  });
});
