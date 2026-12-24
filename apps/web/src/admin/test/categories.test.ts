import { ModifCategorieSchema } from '@gnagnista/shared';
import { produitsExemple } from '@gnagnista/shared/exemples';
import { describe, expect, it } from 'vitest';
import { guideDepart, lireGuide } from '../categories/guide';

describe('guide des tailles', () => {
  it('part des tailles des articles, sans la taille unique', () => {
    expect(guideDepart(produitsExemple()).map((l) => l.taille)).toEqual(['S', 'M', 'L', 'XL']);
    expect(guideDepart([])).toEqual([{ taille: '', poitrine: '', hanches: '' }]);
  });
  it('envoie seulement les lignes remplies', () => {
    const m = { taille: ' M ', poitrine: '89-94', hanches: '' };
    const lu = lireGuide([m, { taille: '', poitrine: ' ', hanches: '' }]);
    expect(lu).toEqual({ guide: [{ taille: 'M', poitrine: '89-94', hanches: '' }] });
    expect(ModifCategorieSchema.safeParse({ guideTailles: (lu as { guide: unknown }).guide }).success).toBe(true);
    expect(lireGuide([])).toEqual({ guide: null });
    expect(lireGuide([{ ...m, taille: '' }])).toEqual({ erreur: 'Une ligne du guide n’a pas de taille.' });
    expect(lireGuide([{ taille: 'S', poitrine: '', hanches: '' }])).toEqual({ erreur: 'Écrivez les mesures de la taille S, ou retirez la ligne.' });
  });
});
