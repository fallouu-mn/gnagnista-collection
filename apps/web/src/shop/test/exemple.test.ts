import { messageCommande } from '@gnagnista/shared';
import { expect, it } from 'vitest';
import { MESSAGE_EXEMPLE } from '../accueil/exemple';

it('l’exemple de l’accueil garde la forme du vrai message, sans lien vers un article', () => {
  const vrai = messageCommande({
    reference: 'GNA-0042', prenom: 'Fatou', telephone: '+221771234567', livraison: { mode: 'LIVRAISON', quartier: 'Mermoz' },
    lignes: [{ nom: 'Robe Awa léopard', taille: 'M', promo: false, quantite: 1, prixUnitaire: 15_000, url: 'LIEN' }],
  });
  expect(MESSAGE_EXEMPLE.replace(/\u00a0/g, ' ')).toBe(vrai.replace('\n   LIEN', ''));
  expect(MESSAGE_EXEMPLE).not.toMatch(/https?:|\/produit\//);
});
