import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSAGES, type Statut, STATUTS } from '@gnagnista/shared';
import { passerStatut } from '../src/services/stock';
import { creerArticle, creerCategorie, creerMonde, type Monde, stockDe } from './outils/monde';

let m: Monde;
let categorieId: string;
let n = 0;
beforeAll(async () => {
  m = await creerMonde();
  categorieId = (await creerCategorie(m.base, 'Robes')).id;
});
afterAll(() => m.fermer());

const article = (stocks: Record<string, number>) => creerArticle(m.base, { nom: `Robe ${++n}`, categorieId, prix: 1000, stocks });
const commande = (lignes: { varianteId: string; quantite: number; retire?: number }[], statut: Statut = 'NOUVELLE') => m.base.order.create({
  data: { jeton: randomUUID(), prenom: 'Test', mode: 'RETRAIT', total: 1000, statut, lignes: { create: lignes.map((l) => ({ ...l, nom: 'Robe', taille: 'M', prixUnitaire: 1000 })) } },
});
const passer = (id: string, vers: Statut) => m.base.$transaction((tx) => passerStatut(tx, id, vers, new Date()));
const statutDe = async (id: string) => (await m.base.order.findUniqueOrThrow({ where: { id } })).statut;

describe('passages de statut', () => {
  it('suit PASSAGES pour les 36 cas : effet exact sur le stock, ou refus sans rien changer', async () => {
    for (const de of STATUTS) for (const vers of STATUTS) {
      const a = await article({ M: 10 });
      const effet = PASSAGES[de][vers];
      const c = await commande([{ varianteId: a.taille('M'), quantite: 3, retire: effet === 1 ? 3 : 0 }], de);
      const essai = passer(c.id, vers);
      if (effet === undefined) await expect(essai, `${de} vers ${vers}`).rejects.toMatchObject({ statut: 409, code: 'PASSAGE_REFUSE' });
      else await essai;
      expect([de, vers, await stockDe(m.base, a.taille('M')), await statutDe(c.id)]).toEqual([de, vers, 10 + 3 * (effet ?? 0), effet === undefined ? de : vers]);
    }
  });
  it('refuse une commande qui n’existe pas', async () => {
    await expect(passer('nimporte', 'ANNULEE')).rejects.toMatchObject({ statut: 404 });
  });
});

describe('stock', () => {
  it('deux confirmations en même temps pour la dernière pièce : une seule passe', async () => {
    const a = await article({ M: 1 });
    const [x, y] = await Promise.all([commande([{ varianteId: a.taille('M'), quantite: 1 }]), commande([{ varianteId: a.taille('M'), quantite: 1 }])]);
    const r = await Promise.allSettled([passer(x.id, 'CONFIRMEE'), passer(y.id, 'CONFIRMEE')]);
    expect(r.map((e) => e.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(r.find((e) => e.status === 'rejected')?.reason).toMatchObject({ code: 'STOCK_INSUFFISANT' });
    expect(await stockDe(m.base, a.taille('M'))).toBe(0);
    expect([await statutDe(x.id), await statutDe(y.id)].sort()).toEqual(['CONFIRMEE', 'NOUVELLE']);
  });
  it('résiste à 12 commandes croisées pour 7 pièces, sans blocage ni stock négatif', async () => {
    const a = await article({ M: 7, L: 7 });
    const lignes = [{ varianteId: a.taille('M'), quantite: 1 }, { varianteId: a.taille('L'), quantite: 1 }];
    const commandes = await Promise.all(Array.from({ length: 12 }, (_, i) => commande(i % 2 ? lignes : [...lignes].reverse())));
    const r = await Promise.allSettled(commandes.map((c) => passer(c.id, 'CONFIRMEE')));
    expect(r.filter((e) => e.status === 'fulfilled')).toHaveLength(7);
    expect([await stockDe(m.base, a.taille('M')), await stockDe(m.base, a.taille('L'))]).toEqual([0, 0]);
  });
  it('ne retire rien si une seule ligne manque', async () => {
    const a = await article({ M: 5, L: 0 });
    const c = await commande([{ varianteId: a.taille('M'), quantite: 2 }, { varianteId: a.taille('L'), quantite: 1 }]);
    await expect(passer(c.id, 'CONFIRMEE')).rejects.toMatchObject({ code: 'STOCK_INSUFFISANT', message: 'Il reste 0 pièce de Robe en taille M. Ajustez le stock avant de confirmer.' });
    expect([await stockDe(m.base, a.taille('M')), await statutDe(c.id)]).toEqual([5, 'NOUVELLE']);
  });
  it('annuler rend exactement le stock retiré, pas la quantité commandée', async () => {
    const a = await article({ M: 2, L: 9 });
    const c = await commande([{ varianteId: a.taille('M'), quantite: 5 }, { varianteId: a.taille('L'), quantite: 4 }], 'PAIEMENT_ATTENDU');
    const { manques } = await passer(c.id, 'A_VERIFIER');
    expect(manques).toEqual([{ nom: 'Robe', taille: 'M', nombre: 3 }]);
    expect([await stockDe(m.base, a.taille('M')), await stockDe(m.base, a.taille('L'))]).toEqual([0, 5]);
    await passer(c.id, 'CONFIRMEE');
    await passer(c.id, 'ANNULEE');
    expect([await stockDe(m.base, a.taille('M')), await stockDe(m.base, a.taille('L'))]).toEqual([2, 9]);
    // Reprise puis nouvelle annulation : rien n'est rendu deux fois.
    await passer(c.id, 'NOUVELLE');
    await passer(c.id, 'ANNULEE');
    expect([await stockDe(m.base, a.taille('M')), await stockDe(m.base, a.taille('L'))]).toEqual([2, 9]);
  });
  it('annule une commande dont la taille a été effacée', async () => {
    const a = await article({ M: 3 });
    const c = await commande([{ varianteId: a.taille('M'), quantite: 1 }]);
    await passer(c.id, 'CONFIRMEE');
    await m.base.variant.delete({ where: { id: a.taille('M') } });
    await passer(c.id, 'ANNULEE');
    const d = await commande([{ varianteId: (await article({ M: 1 })).taille('M'), quantite: 1 }]);
    await m.base.orderItem.updateMany({ where: { commandeId: d.id }, data: { varianteId: null } });
    await expect(passer(d.id, 'CONFIRMEE')).rejects.toMatchObject({ code: 'STOCK_INSUFFISANT' });
  });
});

describe('alertes de stock', () => {
  const alertes = async (produitId: string) => (await m.base.notification.findMany({ where: { produitId } })).map((x) => [x.type, x.message]);
  it('garde une seule alerte par taille, la vraie, et l’enlève quand le stock remonte', async () => {
    const a = await article({ M: 4 });
    const [c, d] = [await commande([{ varianteId: a.taille('M'), quantite: 2 }]), await commande([{ varianteId: a.taille('M'), quantite: 2 }])];
    await passer(c.id, 'CONFIRMEE');
    expect(await alertes(a.id)).toEqual([['STOCK_BAS', `Plus que 2 : ${a.nom}, taille M`]]);
    await passer(d.id, 'CONFIRMEE');
    expect(await alertes(a.id)).toEqual([['EPUISE', `Épuisé : ${a.nom}, taille M`]]);
    await passer(d.id, 'ANNULEE');
    expect(await alertes(a.id)).toEqual([]);
  });
});
