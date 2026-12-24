import { beforeEach, describe, expect, it, vi } from 'vitest';

const garde = new Map<string, string>();
vi.stubGlobal('window', { localStorage: { getItem: (c: string) => garde.get(c) ?? null, setItem: (c: string, v: string) => garde.set(c, v), removeItem: (c: string) => garde.delete(c) } });
const { ajouter, changerQuantite, nombreArticles, relire, retirer, usePanier } = await import('../panier/store');

const lignes = () => usePanier.getState().lignes;
beforeEach(() => usePanier.setState({ lignes: [] }));

describe('panier', () => {
  it('ajoute sans dépasser le stock', () => {
    expect(ajouter('robe', 'v1', 2)).toBe(1);
    expect(ajouter('robe', 'v1', 2)).toBe(2);
    expect(ajouter('robe', 'v1', 2)).toBeNull();
    expect(ajouter('robe', 'v2', 0)).toBeNull();
    expect(lignes()).toEqual([{ slug: 'robe', varianteId: 'v1', quantite: 2 }]);
  });
  it('respecte les limites d’une commande', () => {
    for (let i = 0; i < 25; i++) ajouter('robe', 'v1', 99);
    expect(lignes()[0]!.quantite).toBe(20);
    for (let i = 0; i < 40; i++) ajouter('robe', `x${i}`, 5);
    expect(lignes()).toHaveLength(30);
    expect(ajouter('robe', 'x0', 5)).toBe(2);
  });
  it('« Annuler » remet la ligne à sa place, avec sa quantité', () => {
    ['a', 'b', 'c'].forEach((v) => ajouter('robe', v, 5));
    changerQuantite('b', 3);
    const annuler = retirer('b');
    expect(lignes().map((l) => l.varianteId)).toEqual(['c', 'a']);
    annuler();
    annuler();
    expect(lignes()).toEqual([{ slug: 'robe', varianteId: 'c', quantite: 1 }, { slug: 'robe', varianteId: 'b', quantite: 3 }, { slug: 'robe', varianteId: 'a', quantite: 1 }]);
    expect(nombreArticles(lignes())).toBe(5);
  });
  it('garde des identifiants, jamais un prix', () => {
    ajouter('robe', 'v1', 2);
    expect(JSON.parse(garde.get('gc-panier')!).state).toEqual({ lignes: [{ slug: 'robe', varianteId: 'v1', quantite: 1 }] });
  });
  it('ignore une mémoire abîmée', () => {
    const bonne = { slug: 'robe', varianteId: 'v1', quantite: 2 };
    expect(relire(null)).toEqual({ lignes: [] });
    expect(relire({ lignes: 'x' })).toEqual({ lignes: [] });
    expect(relire({ lignes: [bonne, null, { ...bonne, quantite: -1 }, { ...bonne, quantite: 1.5 }, { slug: 'robe' }] })).toEqual({ lignes: [bonne] });
  });
});
