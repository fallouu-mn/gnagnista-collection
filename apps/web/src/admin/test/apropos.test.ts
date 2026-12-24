import { AproposSchema } from '@gnagnista/shared';
import { APROPOS } from '@gnagnista/shared/exemples';
import { describe, expect, it } from 'vitest';
import { CHAMPS, lireApropos, resteAFaire } from '../apropos/champs';

describe('à propos', () => {
  it('propose tous les champs du contrat', () => {
    expect(['photo', ...CHAMPS.map((c) => c.cle)].sort()).toEqual(Object.keys(AproposSchema.shape).sort());
  });
  it('n’accepte jamais plus que la longueur du contrat', () => {
    for (const { cle, max } of CHAMPS) if (max) {
      expect(AproposSchema.shape[cle].safeParse('a'.repeat(max)).success, cle).toBe(true);
      expect(AproposSchema.shape[cle].safeParse('a'.repeat(max + 1)).success, cle).toBe(false);
    }
  });
  it('dit ce qui manque', () => {
    expect(resteAFaire(APROPOS)).toBe('les échanges');
    expect(resteAFaire({ ...APROPOS, zones: '', horaires: '' })).toBe('où vous livrez, les échanges et vos horaires');
    expect(resteAFaire({ ...APROPOS, photo: null, horaires: '', echanges: 'Non' })).toBe('votre photo et vos horaires');
  });
  it('nettoie, ou montre le champ à corriger', () => {
    expect(lireApropos({ ...APROPOS, zones: ' Dakar ' })).toEqual({ apropos: { ...APROPOS, zones: 'Dakar' } });
    expect(lireApropos({ ...APROPOS, lancement: 'décembre' })).toEqual({ erreurs: { lancement: 'Choisissez un mois.' } });
  });
});
