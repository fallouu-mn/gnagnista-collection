import { describe, expect, it } from 'vitest';
import {
  fcfa, finDeJournee, lienWave, lienWaveValide, lienWhatsApp, messageCommande, NouvelleCommandeSchema, numeroLocal,
  optionPaiement, PASSAGES, pourcentage, prixActif, reference, total,
} from '../src';

const robe = { prix: 25000, prixPromo: 20000, promoFin: finDeJournee('2026-12-31') };

describe('prix', () => {
  it('applique la promo jusqu’au dernier soir, puis revient seule', () => {
    expect(prixActif(robe, new Date('2026-12-31T23:59:00Z'))).toBe(20000);
    expect(pourcentage(robe, new Date('2026-12-31T23:59:00Z'))).toBe(20);
    expect(prixActif(robe, new Date('2027-01-01T00:00:00Z'))).toBe(25000);
    expect(pourcentage(robe, new Date('2027-01-01T00:00:00Z'))).toBe(0);
  });
  it('ignore une promo plus chère que le prix, ou pas encore commencée', () => {
    expect(prixActif({ prix: 10000, prixPromo: 12000 })).toBe(10000);
    expect(prixActif({ prix: 10000, prixPromo: 8000, promoDebut: new Date('2100-01-01') })).toBe(10000);
  });
  it('écrit les montants avec des espaces ordinaires', () => {
    expect([fcfa(500), fcfa(15000), fcfa(1250000)]).toEqual(['500 FCFA', '15 000 FCFA', '1 250 000 FCFA']);
    expect([reference(42), reference(12345)]).toEqual(['GNA-0042', 'GNA-12345']);
  });
});

describe('paiement', () => {
  const r = { beneficiaire: 'Gnagna Diouf', numero: '221783655983' };
  it('reste en mode manuel tant que les comptes marchands ne sont pas ouverts', () => {
    for (const moyen of ['WAVE', 'ORANGE_MONEY'] as const) {
      expect(optionPaiement(moyen, 39000, { ...r, lienWave: '' })).toEqual({ mode: 'manuel', moyen, montant: 39000, beneficiaire: 'Gnagna Diouf', numero: '78 365 59 83' });
    }
  });
  it('passe en lien dès que le réglage existe, avec le montant exact', () => {
    const o = optionPaiement('WAVE', 39000, { ...r, lienWave: 'https://pay.wave.com/m/M_test/c/sn/?amount=1' });
    expect(o).toMatchObject({ mode: 'lien', url: 'https://pay.wave.com/m/M_test/c/sn/?amount=39000' });
    expect(optionPaiement('ORANGE_MONEY', 39000, r, 'https://exemple.test/x')).toMatchObject({ mode: 'lien' });
  });
  it('refuse un faux lien Wave et un montant invalide', () => {
    for (const l of ['http://pay.wave.com/m/x', 'https://pay.wave.com.pirate.sn/m/x', 'https://x@pay.wave.com/m/x', 'https://pay.wave.com/autre', 'nimporte']) expect(lienWaveValide(l)).toBe(false);
    for (const m of [0, -5, 10.5, NaN]) expect(() => lienWave('https://pay.wave.com/m/x', m)).toThrow();
    expect(numeroLocal('+221 78 365 59 83')).toBe('78 365 59 83');
  });
});

describe('message WhatsApp', () => {
  const lignes = [
    { nom: 'Robe Awa', taille: 'M', couleur: 'bordeaux', promo: false, quantite: 1, prixUnitaire: 15000, url: 'https://s.sn/produit/robe-awa' },
    { nom: 'Ensemble Sira', taille: 'S', couleur: null, promo: true, quantite: 2, prixUnitaire: 12000, url: 'https://s.sn/produit/ensemble-sira' },
  ];
  it('suit le modèle du cahier des charges', () => {
    expect(total(lignes)).toBe(39000);
    expect(messageCommande({ reference: 'GNA-0042', prenom: ' Fatou ', livraison: { mode: 'LIVRAISON', quartier: 'Mermoz' }, lignes })).toBe(
`Bonjour Gnagnista Collection, je souhaite commander :

*Commande GNA-0042*

1. Robe Awa, taille M, bordeaux
   1 x 15 000 = 15 000 FCFA
   https://s.sn/produit/robe-awa

2. Ensemble Sira, taille S (promo)
   2 x 12 000 = 24 000 FCFA
   https://s.sn/produit/ensemble-sira

*Total : 39 000 FCFA* (hors livraison)

Prénom : Fatou
Livraison à : Mermoz`);
  });
  it('indique le paiement et le retrait, et neutralise les astérisques', () => {
    const m = messageCommande({ reference: 'GNA-0043', prenom: '*Awa*', livraison: { mode: 'RETRAIT', ville: 'Thiaroye' }, lignes, payePar: 'ORANGE_MONEY' });
    expect(m).toContain('*Payé par Orange Money*, je vous envoie la capture');
    expect(m).toContain('Prénom : Awa\nRetrait sur place, à Thiaroye');
    expect(decodeURIComponent(lienWhatsApp('+221 78 365 59 83', m))).toBe(`https://wa.me/221783655983?text=${m}`);
  });
});

describe('commande', () => {
  const ok = { lignes: [{ varianteId: 'v1', quantite: 1 }], prenom: 'Fatou', paiement: null, totalVu: 15000 };
  it('demande le quartier pour une livraison, pas pour un retrait', () => {
    expect(NouvelleCommandeSchema.safeParse({ ...ok, mode: 'RETRAIT' }).success).toBe(true);
    expect(NouvelleCommandeSchema.safeParse({ ...ok, mode: 'LIVRAISON', quartier: ' ' }).error!.issues[0]!.message).toBe('Écrivez votre quartier, ou votre ville.');
    expect(NouvelleCommandeSchema.safeParse({ ...ok, mode: 'LIVRAISON', quartier: 'Paris, France' }).success).toBe(true);
    expect(NouvelleCommandeSchema.safeParse({ ...ok, mode: 'RETRAIT', prenom: ' ' }).success).toBe(false);
  });
  it('rend toujours autant de stock qu’il en a retiré', () => {
    expect((PASSAGES.PAIEMENT_ATTENDU.A_VERIFIER ?? 0) + (PASSAGES.A_VERIFIER.ANNULEE ?? 0)).toBe(0);
    expect((PASSAGES.NOUVELLE.CONFIRMEE ?? 0) + (PASSAGES.CONFIRMEE.ANNULEE ?? 0)).toBe(0);
    expect((PASSAGES.PAIEMENT_ATTENDU.A_VERIFIER ?? 0) + (PASSAGES.A_VERIFIER.CONFIRMEE ?? 0) + (PASSAGES.CONFIRMEE.ANNULEE ?? 0)).toBe(0);
  });
});
