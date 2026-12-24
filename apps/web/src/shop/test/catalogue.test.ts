import { describe, expect, it } from 'vitest';
import { avecFiltre, lireFiltres, nombreActifs, trierTailles } from '../catalogue/filtres';
import { estFini, messagePastille, messageStock } from '../composants/Prix';

const lire = (t: string) => lireFiltres(new URLSearchParams(t));

describe('filtres dans l’adresse', () => {
  it('lit ce qui est valable et ignore le reste', () => {
    expect(lire('q=%20robe%20&categorie=robes&prixMin=1000&tri=-prix&page=3')).toMatchObject({ q: 'robe', categorie: 'robes', prixMin: 1000, tri: '-prix', pages: 3 });
    expect(lire('q=%20&prixMin=-5&prixMax=1e9&tri=nimporte&page=abc')).toEqual({ q: undefined, categorie: undefined, taille: undefined, couleur: undefined, prixMin: undefined, prixMax: undefined, tri: undefined, pages: 1 });
    expect(lire('page=99999').pages).toBe(40);
  });
  it('repart de la première page quand un filtre change', () => {
    const p = new URLSearchParams('q=robe&page=3');
    expect(avecFiltre(p, 'taille', 'M').toString()).toBe('q=robe&taille=M');
    expect(avecFiltre(p, 'q', null).toString()).toBe('');
    expect(avecFiltre(p, 'page', '4').toString()).toBe('q=robe&page=4');
  });
  it('compte les réglages du panneau, le prix une seule fois', () => {
    expect(nombreActifs(lire('q=robe&categorie=robes'))).toBe(0);
    expect(nombreActifs(lire('taille=M&prixMin=1000&prixMax=2000&tri=prix'))).toBe(3);
  });
  it('range les tailles comme sur une étiquette', () => {
    expect(trierTailles(['Taille unique', '38', 'XL', 'S', '36', 'M', 'S'])).toEqual(['S', 'M', 'XL', '36', '38', 'Taille unique']);
  });
});

describe('pastille', () => {
  it('ne parle de rareté que sous le vrai seuil', () => {
    expect(messageStock(3, 2)).toBeNull();
    expect(messageStock(2, 2)).toBe('Plus que 2');
    expect(messageStock(1, 2)).toBe('Dernière pièce');
    expect(messageStock(1, 0)).toBe('Dernière pièce');
    expect(messageStock(0, 2)).toBeNull();
  });
  it('se tait sur un article « Sold out », même en promo', () => {
    expect(messagePastille({ pourcentage: 20, stockTotal: 0, seuil: 2 })).toBeNull();
    expect(estFini({ stockTotal: 0 })).toBe(true);
    expect(estFini({ stockTotal: 1 })).toBe(false);
    expect(messagePastille({ pourcentage: 20, stockTotal: 1, seuil: 2 })).toBe('−20 %');
    expect(messagePastille({ pourcentage: 0, stockTotal: 9, seuil: 2 })).toBeNull();
  });
});
