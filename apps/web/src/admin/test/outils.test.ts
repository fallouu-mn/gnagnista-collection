import { APROPOS, produitsExemple } from '@gnagnista/shared/exemples';
import { describe, expect, it } from 'vitest';
import { destination } from '../alertes/destination';
import { completion, manquants } from '../apropos/champs';
import { trierCommandes } from '../commandes/statuts';
import { entier, pluriel, quand } from '../outils';
import { chercher, stockBas } from '../produits/calculs';

describe('écriture', () => {
  const maintenant = new Date('2026-12-24T15:00:00Z');
  it('dit quand, à l’heure de Dakar', () => {
    expect(quand('2026-12-24T14:02:00Z', maintenant)).toBe('Aujourd’hui, 14 h 02');
    expect(quand('2026-12-23T09:30:00Z', maintenant)).toBe('Hier, 9 h 30');
    expect(quand('2026-12-20T00:05:00Z', maintenant)).toBe('20 décembre, 0 h 05');
  });
  it('accorde et lit un prix écrit librement', () => {
    expect([pluriel(0, 'pièce'), pluriel(1, 'pièce'), pluriel(2, 'pièce')]).toEqual(['0 pièce', '1 pièce', '2 pièces']);
    expect([entier('15 000 F'), entier(''), entier('abc')]).toEqual([15000, null, null]);
  });
});

describe('listes', () => {
  const produits = produitsExemple();
  it('cherche sans accent, dans le nom et la catégorie', () => {
    const nom = (id: string) => (id === 'cat-robes' ? 'Robes' : 'Ensembles');
    expect(chercher(produits, 'LEOPARD', nom).map((p) => p.id)).toEqual(['ex-awa']);
    expect(chercher(produits, 'ensembles jaune', nom).map((p) => p.id)).toEqual(['ex-jaune']);
  });
  it('met l’article épuisé en tête du stock bas', () => {
    expect(stockBas(produits, 2).map((p) => p.id)).toEqual(['ex-rouge', 'ex-awa', 'ex-marine', 'ex-marron']);
  });
  it('place les commandes à traiter d’abord', () => {
    const c = (statut: string) => ({ statut }) as Parameters<typeof trierCommandes>[0][number];
    expect(trierCommandes([c('LIVREE'), c('NOUVELLE'), c('CONFIRMEE'), c('A_VERIFIER')]).map((x) => x.statut)).toEqual(['A_VERIFIER', 'NOUVELLE', 'LIVREE', 'CONFIRMEE']);
  });
  it('mène chaque alerte au bon écran', () => {
    const a = { id: 'a', message: '', lue: false, creeLe: '', commandeId: null, produitId: 'p1' } as const;
    expect(destination({ ...a, type: 'EPUISE' })).toBe('/admin/produits/p1');
    expect(destination({ ...a, type: 'PROMO_BIENTOT_FINIE' })).toBe('/admin/promos/regler?produits=p1');
    expect(destination({ ...a, type: 'COMMANDE', produitId: null, commandeId: 'c1' })).toBe('/admin/commandes/c1');
  });
});

it('compte ce qui manque à la page À propos', () => {
  const vide = { ...APROPOS, zones: '', horaires: '' };
  expect(manquants(vide)).toEqual(['zones', 'echanges', 'horaires']);
  expect(completion(vide)).toBe(78);
  expect(manquants(APROPOS)).toEqual(['echanges']);
  expect(completion(APROPOS)).toBe(92);
});
