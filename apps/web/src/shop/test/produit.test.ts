import type { Variante } from '@gnagnista/shared';
import { describe, expect, it } from 'vitest';
import { choixDeDepart, couleursDe, messagePrevenir, taillesDe } from '../produit/choix';

const v = (taille: string, couleur: string, stock: number): Variante => ({ id: `${taille}-${couleur}`, taille, couleur, codeCouleur: null, stock });

describe('choix de la taille et de la couleur', () => {
  it('ouvre sur la première couleur en stock', () => {
    const variantes = [v('M', 'rouge', 0), v('L', 'noir', 1), v('S', 'noir', 0), v('M', 'noir', 2)];
    expect(choixDeDepart(variantes)).toEqual({ couleur: 'noir', taille: null });
    expect(couleursDe(variantes).map((c) => c.nom)).toEqual(['rouge', 'noir']);
    expect(taillesDe(variantes, 'noir').map((x) => x.taille)).toEqual(['S', 'M', 'L']);
  });
  it('choisit la taille s’il n’y en a qu’une', () => {
    expect(choixDeDepart([v('Taille unique', '', 3)])).toEqual({ couleur: '', taille: 'Taille unique' });
    expect(choixDeDepart([])).toEqual({ couleur: '', taille: null });
  });
  it('précise la couleur dans « Me prévenir » seulement si elle compte', () => {
    expect(messagePrevenir({ nom: 'Robe Awa', variantes: [v('S', 'rouge', 0)] }, v('S', 'rouge', 0))).toBe('Bonjour, pouvez-vous me prévenir quand Robe Awa revient en taille S ?');
    expect(messagePrevenir({ nom: 'Robe Awa', variantes: [v('S', 'rouge', 0), v('S', 'noir', 1)] }, v('S', 'rouge', 0))).toContain('en taille S, rouge ?');
  });
});
