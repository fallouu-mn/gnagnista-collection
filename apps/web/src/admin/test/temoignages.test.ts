import { describe, expect, it } from 'vitest';
import { avecReponse, blocage, messageDemande } from '../temoignages/demande';

describe('témoignages', () => {
  it('prépare le message avec le prénom', () => {
    expect(messageDemande('Fatou Ndoye')).toBe('Bonjour Fatou ! Merci pour votre achat chez Gnagnista Collection. Êtes-vous contente de votre tenue ? Répondez par 1, 2 ou 3 :\n1. Très satisfaite\n2. Satisfaite\n3. Pas satisfaite\nEt si vous voulez, ajoutez une phrase. Je peux afficher votre réponse et votre nom sur mon site ?');
    expect(messageDemande('  ')).toMatch(/^Bonjour ! Merci/);
  });
  it('écrit sa réponse sans toucher à sa phrase', () => {
    expect(avecReponse('', 'Très satisfaite')).toBe('Très satisfaite');
    expect(avecReponse('La robe est belle.', 'Satisfaite')).toBe('Satisfaite. La robe est belle.');
    expect(avecReponse('Satisfaite. La robe est belle.', 'Très satisfaite')).toBe('Très satisfaite. La robe est belle.');
    expect(avecReponse('Satisfaite', 'Satisfaite')).toBe('Satisfaite');
  });
  it('bloque la publication sans accord ou sans texte', () => {
    expect(blocage({ message: 'Merci', accord: true })).toEqual({});
    expect(blocage({ message: 'Merci', accord: false })).toEqual({ accord: 'Il faut l’accord de la cliente pour afficher son avis.' });
    expect(Object.keys(blocage({ message: ' ', accord: false }))).toEqual(['message', 'accord']);
  });
});
