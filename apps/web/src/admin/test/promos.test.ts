import { produitsExemple } from '@gnagnista/shared/exemples';
import { describe, expect, it } from 'vitest';
import { lirePromo, prixApres, promoAvant, saisieDepart } from '../promos/modele';

const tous = produitsExemple(new Date('2026-12-24T12:00:00Z'));
const awa = tous.find((p) => p.id === 'ex-awa')!;
const rouge = tous.find((p) => p.id === 'ex-rouge')!;
const jour = '2026-12-24';

describe('promo', () => {
  it('prépare la demande du contrat', () => {
    const s = { ...saisieDepart([awa, rouge]), pourcentage: '20', fin: '2026-12-31' };
    expect(lirePromo(s, tous, jour)).toEqual({ promo: { produits: ['ex-rouge', 'ex-awa'], pourcentage: 20, fin: '2026-12-31' } });
    expect(lirePromo({ ...s, mode: 'prix', prix: '12000', fin: '' }, tous, jour)).toEqual({ promo: { produits: ['ex-rouge', 'ex-awa'], prixPromo: 12000, fin: null } });
  });
  it('dit quoi corriger', () => {
    const s = saisieDepart([]);
    expect(lirePromo({ ...s, fin: '2026-12-23' }, tous, jour)).toEqual({ erreurs: { produits: 'Choisissez au moins un article.', fin: 'Choisissez une date à venir.', pourcentage: 'Choisissez une réduction entre 1 et 90 %.' } });
    expect(lirePromo({ ...s, produits: ['ex-awa', 'ex-rouge'], mode: 'prix', prix: '15000' }, tous, jour)).toEqual({ erreurs: { prixPromo: 'Trop élevé : Robe Awa léopard coûte 15 000 FCFA.' } });
  });
  it('montre le prix avant d’enregistrer, seulement quand il convient', () => {
    const s = saisieDepart([]);
    expect([prixApres({ ...s, pourcentage: '30' }, awa), prixApres({ ...s, mode: 'prix', prix: '12 000' }, awa)]).toEqual([10500, 12000]);
    expect([prixApres(s, awa), prixApres({ ...s, pourcentage: '95' }, awa), prixApres({ ...s, mode: 'prix', prix: '15000' }, awa)]).toEqual([null, null, null]);
  });
  it('repart de la promo à prolonger, et sait la remettre', () => {
    expect(saisieDepart([rouge])).toMatchObject({ mode: 'prix', prix: '20000', fin: '2027-01-01' });
    expect(promoAvant(rouge)).toEqual({ prixPromo: 20000, promoFin: '2027-01-01' });
    expect(promoAvant(awa)).toEqual({ prixPromo: null, promoFin: null });
  });
});
