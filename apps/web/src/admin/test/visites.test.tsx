import { ACTIONS } from '@gnagnista/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Ecart } from '../visites/Ecart';
import { ecart, phrase, venue } from '../visites/textes';

const e = (action: string, detail: string | null = null, nom?: string) => ({ action, date: '2026-12-24T14:02:00Z', detail, produit: nom ? { nom, slug: 'x' } : null, commande: null });

it('colle les guillemets au texte par des espaces insécables', () => {
  expect(phrase(e('RECHERCHE', 'robe longue'), false)).toBe('Cherche «\u00a0robe longue\u00a0»');
});

describe('visites', () => {
  it('cache l’écart tant que la période d’avant vaut 0', () => {
    for (const jours of [1, 7, 30] as const) {
      expect(ecart(40, 0, jours)).toBeNull();
      expect(ecart(0, 0, jours)).toBeNull();
      expect(renderToStaticMarkup(<Ecart s={{ visiteuses: 40, precedentes: 0, jours }} />)).toBe('');
    }
    expect(renderToStaticMarkup(<Ecart s={{ visiteuses: 40, precedentes: 30, jours: 7 }} />)).toContain('10 de plus que les 7 jours d’avant');
  });
  it('dit l’écart en mots simples', () => {
    expect(ecart(20, 30, 30)).toBe('10 de moins que les 30 jours d’avant');
    expect(ecart(30, 30, 7)).toBe('Autant que les 7 jours d’avant');
    expect(ecart(31, 30, 1)).toBe('1 de plus que toute la journée d’hier');
  });
  it('raconte la visite', () => {
    expect(phrase(e('PAGE', '/'), true)).toBe('Arrive sur l’accueil');
    expect(phrase(e('PAGE', '/boutique'), false)).toBe('Ouvre la boutique');
    expect(phrase(e('PANIER_AJOUT', 'Taille M', 'Robe Awa'), false)).toBe('Ajoute Robe Awa, taille M, au panier');
    expect(phrase(e('PRODUIT_VU'), false)).toBe('Regarde un article retiré depuis');
    expect(phrase(e('FILTRE', 'Couleur : rouge'), false)).toBe('Filtre par couleur : rouge');
    for (const a of ACTIONS) expect(phrase(e(a, 'x', 'Robe'), false), a).not.toContain('autre action');
    expect(venue({ provenance: 'TikTok', appareil: 'telephone' })).toBe('venue de TikTok, sur téléphone');
    expect(venue({ provenance: 'direct', appareil: 'inconnu' })).toBe('venue directement');
  });
});
