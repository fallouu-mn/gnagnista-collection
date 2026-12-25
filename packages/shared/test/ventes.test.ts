import { describe, expect, it } from 'vitest';
import { bornesVentes, type CommandeVendue, compterVentes, PERIODES_VENTES } from '../src';

const bornes = (maintenant: string) => PERIODES_VENTES.map((p) => {
  const { debut, fin } = bornesVentes(p, new Date(maintenant));
  return [debut.toISOString().slice(0, 16), fin.toISOString().slice(0, 16)];
});

describe('périodes', () => {
  it('suit les jours de Dakar, et change d’année en janvier', () => {
    expect(bornes('2027-01-03T23:59:59Z')).toEqual([
      ['2027-01-03T00:00', '2027-01-04T00:00'], ['2026-12-28T00:00', '2027-01-04T00:00'], ['2027-01-01T00:00', '2027-01-04T00:00'], ['2026-12-01T00:00', '2027-01-01T00:00'],
    ]);
  });
  it('prend tout février, année bissextile comprise', () => {
    expect(bornes('2028-03-31T08:00:00Z')[3]).toEqual(['2028-02-01T00:00', '2028-03-01T00:00']);
  });
});

describe('compte des ventes', () => {
  const maintenant = new Date('2026-12-25T10:00:00Z');
  const ligne = (produitId: string | null, nom: string, prixUnitaire: number, quantite = 1) => ({ produitId, nom, prixUnitaire, quantite });
  const directe = (id: string, nom: string, prixUnitaire: number, produitId: string | null = null) => ({ id, produitId, nom, taille: 'M', couleur: '', promo: false, prixUnitaire, creeLe: maintenant.toISOString() });
  it('sépare le site, les ventes hors du site et les moyens de paiement', () => {
    const commandes: CommandeVendue[] = [
      { paiement: 'WAVE', lignes: [ligne('a', 'Robe', 15000, 2), ligne('b', 'Jupe', 8000)] },
      { paiement: 'ORANGE_MONEY', lignes: [ligne('b', 'Jupe', 8000)] },
      { paiement: null, lignes: [ligne('a', 'Robe', 15000)] },
    ];
    const v = compterVentes('mois', commandes, [directe('1', 'Robe', 12000, 'a'), directe('2', 'Sac', 5000)], maintenant);
    expect(v).toMatchObject({
      periode: 'mois', debut: '2026-12-01', fin: '2026-12-25', total: 78000, pieces: 7,
      site: { total: 61000, commandes: 3, pieces: 5, moyens: { WAVE: { total: 38000, commandes: 1 }, ORANGE_MONEY: { total: 8000, commandes: 1 }, AUTRE: { total: 15000, commandes: 1 } } },
      horsSite: { total: 17000, pieces: 2 },
    });
    expect(v.horsSite.ventes[0]).not.toHaveProperty('produitId');
    expect(v.articles).toEqual([{ produitId: 'a', nom: 'Robe', pieces: 4, total: 57000 }, { produitId: 'b', nom: 'Jupe', pieces: 2, total: 16000 }, { produitId: null, nom: 'Sac', pieces: 1, total: 5000 }]);
  });
  it('réunit une taille effacée avec son article, et reste à zéro sans vente', () => {
    const v = compterVentes('jour', [{ paiement: null, lignes: [ligne(null, 'Robe', 10000), ligne('a', 'Robe', 10000)] }], [], maintenant);
    expect(v.articles).toEqual([{ produitId: 'a', nom: 'Robe', pieces: 2, total: 20000 }]);
    expect(compterVentes('jour', [], [], maintenant)).toMatchObject({ total: 0, pieces: 0, articles: [], debut: '2026-12-25', fin: '2026-12-25' });
  });
});
