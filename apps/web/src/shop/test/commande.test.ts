import { fcfa } from '@gnagnista/shared';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('window', { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
const { aRappeler } = await import('../commande/store');
const { erreursInfos } = await import('../commande/verifier');
const { changements, empreinte, messageDuLien, morceaux, noteDePrix } = await import('../commande/changements');
const { retirerCommandees, usePanier } = await import('../panier/store');

describe('infos de la commande', () => {
  it('demande prénom, téléphone et quartier pour une livraison, sans le quartier pour un retrait', () => {
    const telephone = 'Écrivez votre numéro de téléphone.';
    expect(erreursInfos({ prenom: ' ', telephone: '', quartier: '', mode: 'LIVRAISON' })).toEqual({ prenom: 'Écrivez votre prénom.', telephone, quartier: 'Écrivez votre quartier, ou votre ville.' });
    expect(erreursInfos({ prenom: '', telephone: '', quartier: '', mode: 'RETRAIT' })).toEqual({ prenom: 'Écrivez votre prénom.', telephone });
    expect(erreursInfos({ prenom: 'Fatou', telephone: '77 123 45 67', quartier: 'Mermoz', mode: 'LIVRAISON' })).toEqual({});
  });
});

describe('rappel de la commande', () => {
  const c = { reference: 'GNA-0042', jeton: 'j', moyen: null, etape: 'PRETE' as const, whatsappUrl: null, lignes: [], creeLe: 1000 };
  it('rappelle toujours un paiement attendu, et la question sur le message pendant une semaine', () => {
    expect(aRappeler(null, 0)).toBe(false);
    expect(aRappeler(c, 1000 + 604_799_000)).toBe(true);
    expect(aRappeler(c, 1000 + 604_800_000)).toBe(false);
    expect(aRappeler({ ...c, etape: 'A_PAYER' }, 9e12)).toBe(true);
  });
});

describe('panier changé', () => {
  const ligne = (plus = {}) => ({ varianteId: 'a', prixUnitaire: 20000, prixVu: 20000, quantite: 1, voulue: 1, ...plus });
  it('note seulement les prix qui ont bougé', () => {
    expect(noteDePrix(ligne())).toBeUndefined();
    expect(noteDePrix(ligne({ prixUnitaire: 25000 }))).toBe(`Nouveau prix : ${fcfa(25000)}, au lieu de ${fcfa(20000)}`);
  });
  it('dit en une phrase ce qui a changé, et rien si rien n’a bougé', () => {
    const parti = { slug: 'x', varianteId: 'x', quantite: 1 };
    expect(changements({ lignes: [ligne()], disparues: [] })).toBeNull();
    expect(changements({ lignes: [ligne({ prixUnitaire: 1 }), ligne({ quantite: 0 })], disparues: [parti] })).toBe('Un prix a changé. Il reste moins de pièces. Un article n’est plus en vente.');
  });
  it('reconnaît un panier qui a bougé depuis qu’elle l’a accepté', () => {
    const avant = empreinte({ lignes: [ligne()], disparues: [] });
    expect(empreinte({ lignes: [ligne({ prixVu: 1 })], disparues: [] })).toBe(avant);
    for (const plus of [{ prixUnitaire: 1 }, { quantite: 0 }]) expect(empreinte({ lignes: [ligne(plus)], disparues: [] })).not.toBe(avant);
  });
  it('garde ce qui a été ajouté après la commande', () => {
    usePanier.setState({ lignes: [{ slug: 'x', varianteId: 'a', quantite: 3 }, { slug: 'x', varianteId: 'b', quantite: 1 }, { slug: 'x', varianteId: 'c', quantite: 1 }] });
    retirerCommandees([{ varianteId: 'a', quantite: 2 }, { varianteId: 'b', quantite: 1 }]);
    expect(usePanier.getState().lignes).toEqual([{ slug: 'x', varianteId: 'a', quantite: 1 }, { slug: 'x', varianteId: 'c', quantite: 1 }]);
  });
});

describe('aperçu du message', () => {
  it('relit le lien WhatsApp et met en gras comme lui', () => {
    const m = messageDuLien(`https://wa.me/221?text=${encodeURIComponent('Bonjour\n*Total : 5 FCFA* (hors livraison)\n2 * 3')}`);
    expect(morceaux(m)).toEqual([{ texte: 'Bonjour\n', gras: false }, { texte: 'Total : 5 FCFA', gras: true }, { texte: ' (hors livraison)\n2 * 3', gras: false }]);
    expect(messageDuLien('https://wa.me/221')).toBe('');
  });
});
