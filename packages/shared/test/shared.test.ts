import { describe, expect, it } from 'vitest';
import {
  avecIndicatif, detailTaille, erreurFin, fcfa, finDeJournee, finsRapides, jourDakar, lienWave, lienWaveValide, lienWhatsApp, lireTelephone, messageCommande, messageVendeuse, NouvelleCommandeSchema, numeroAffiche, numeroLocal, PromoSchema,
  optionPaiement, PASSAGES, pourcentage, prixActif, prixReduit, reference, total,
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
  it('calcule un prix promo entier à partir d’une réduction', () => {
    expect([prixReduit(25000, 30), prixReduit(9000, 15), prixReduit(12345, 15), prixReduit(12350, 33)]).toEqual([17500, 7650, 10493, 8275]);
    // Un demi-franc s'arrondit toujours au-dessus, sans erreur de virgule.
    for (const [prix, r, attendu] of [[50, 1, 50], [50, 7, 47], [150, 33, 101], [250, 29, 178]] as const) expect(prixReduit(prix, r), `${prix} à -${r} %`).toBe(attendu);
    // La réduction affichée à la cliente est celle qui a été choisie.
    for (let r = 1; r <= 90; r++) expect(pourcentage({ prix: 15000, prixPromo: prixReduit(15000, r) })).toBe(r);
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
    expect(messageCommande({ reference: 'GNA-0042', prenom: ' Fatou ', telephone: '+221771234567', livraison: { mode: 'LIVRAISON', quartier: 'Mermoz' }, lignes })).toBe(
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
Téléphone : +221 77 123 45 67
Livraison à : Mermoz`);
  });
  it('prépare le message de la vendeuse selon l’étape, toujours avec la référence', () => {
    const c = { reference: 'GNA-0042', prenom: '*Fatou*', total: 39000, statut: 'NOUVELLE', paiement: null, envoiConfirme: false } as const;
    expect(messageVendeuse(c, 'Gnagna')).toBe('Bonjour Fatou, c’est Gnagna, de Gnagnista Collection.\n\nJ’ai bien reçu votre commande *GNA-0042*, de 39 000 FCFA, sur le site, mais pas votre message WhatsApp. Voulez-vous toujours ces articles ?');
    expect(messageVendeuse({ ...c, statut: 'PAIEMENT_ATTENDU', paiement: 'WAVE' }, 'Gnagna')).toContain('attend votre paiement par Wave');
    expect(messageVendeuse({ ...c, statut: 'A_VERIFIER', paiement: 'WAVE' }, 'Gnagna')).toContain('avoir payé par Wave votre commande *GNA-0042*');
    for (const s of ['CONFIRMEE', 'LIVREE', 'ANNULEE'] as const) expect(messageVendeuse({ ...c, statut: s }, '')).toBe('Bonjour Fatou, ici Gnagnista Collection.\n\nJe vous écris au sujet de votre commande *GNA-0042*, de 39 000 FCFA.');
  });
  it('n’écrit jamais « taille » devant « Taille unique »', () => {
    expect(['M', '38', 'Taille unique', 'taille unique', ' Taille 2 ans'].map(detailTaille)).toEqual(['taille M', 'taille 38', 'taille unique', 'taille unique', 'taille 2 ans']);
    const m = messageCommande({ reference: 'GNA-0044', prenom: 'Fatou', telephone: '+33612345678', livraison: { mode: 'LIVRAISON', quartier: 'Mermoz' }, lignes: [{ ...lignes[0]!, nom: 'Ensemble Mame cacao', taille: 'Taille unique', couleur: 'cacao' }] });
    expect(m).toContain('1. Ensemble Mame cacao, taille unique, cacao\n');
  });
  it('indique le paiement et le retrait, et neutralise les astérisques', () => {
    const m = messageCommande({ reference: 'GNA-0043', prenom: '*Awa*', telephone: null, livraison: { mode: 'RETRAIT', ville: 'Thiaroye' }, lignes, payePar: 'ORANGE_MONEY' });
    expect(m).toContain('*Payé par Orange Money*, je vous envoie la capture');
    expect(m).toContain('Prénom : Awa\nRetrait sur place, à Thiaroye');
    expect(decodeURIComponent(lienWhatsApp('+221 78 365 59 83', m))).toBe(`https://wa.me/221783655983?text=${m}`);
  });
});

describe('téléphone', () => {
  const lu = (saisie: string) => { const r = lireTelephone(saisie); return 'numero' in r ? r.numero : r.erreur; };
  it('ajoute +221 à un mobile du Sénégal, quelle que soit la façon de l’écrire', () => {
    for (const s of ['771234567', '77 123 45 67', '77-123-45-67', ' 77.123.45.67 ', '+221 77 123 45 67', '00221771234567', '221771234567']) expect(lu(s), s).toBe('+221771234567');
  });
  it('accepte les autres pays avec leur indicatif', () => {
    expect(['+33 6 12 34 56 78', '0033612345678', '+33 (0)6 12 34 56 78', '+33 06 12 34 56 78'].map(lu)).toEqual(Array(4).fill('+33612345678'));
    expect([lu('+1 (212) 555-0142'), lu('+39 333 123 4567'), lu('+222 22 12 34 56')]).toEqual(['+12125550142', '+393331234567', '+22222123456']);
  });
  it('dit clairement ce qui ne va pas', () => {
    expect(lu('  ')).toBe('Écrivez votre numéro de téléphone.');
    for (const s of ['77 123 45', '33 123 45 67', '+221 33 123 45 67', '+221 77 123', 'Fatou', '77 123 45 67 x']) expect(lu(s), s).toMatch(/^Écrivez les 9 chiffres/);
    for (const s of ['06 12 34 56 78', '33612345678']) expect(lu(s), s).toMatch(/^Hors du Sénégal, commencez par \+/);
    for (const s of ['+33 6 12', '+', '+0 123 456 789', '+1234567890123456']) expect(lu(s), s).toMatch(/^Ce numéro ne semble pas complet/);
  });
  it('se relit sans changer, et s’affiche groupé', () => {
    for (const n of ['+221771234567', '+33612345678', '+12125550142']) expect(lu(n)).toBe(n);
    expect(['+221771234567', '221783655983', '+33612345678', '+12125550142'].map(numeroAffiche)).toEqual(['+221 77 123 45 67', '+221 78 365 59 83', '+33 6 12 34 56 78', '+12125550142']);
    expect(['+33', ' 0033', '77', '', '06'].map(avecIndicatif)).toEqual([true, true, false, false, false]);
  });
});

describe('commande', () => {
  const ok = { lignes: [{ varianteId: 'v1', quantite: 1 }], prenom: 'Fatou', telephone: '77 123 45 67', paiement: null, totalVu: 15000 };
  it('demande le quartier pour une livraison, pas pour un retrait', () => {
    expect(NouvelleCommandeSchema.safeParse({ ...ok, mode: 'RETRAIT' }).success).toBe(true);
    expect(NouvelleCommandeSchema.safeParse({ ...ok, mode: 'LIVRAISON', quartier: ' ' }).error!.issues[0]!.message).toBe('Écrivez votre quartier, ou votre ville.');
    expect(NouvelleCommandeSchema.safeParse({ ...ok, mode: 'LIVRAISON', quartier: 'Paris, France' }).success).toBe(true);
    expect(NouvelleCommandeSchema.safeParse({ ...ok, mode: 'RETRAIT', prenom: ' ' }).success).toBe(false);
  });
  it('demande le téléphone dans tous les cas, et le rend au format international', () => {
    for (const mode of [{ mode: 'RETRAIT' }, { mode: 'LIVRAISON', quartier: 'Mermoz' }]) for (const paiement of [null, 'WAVE', 'ORANGE_MONEY']) {
      const lire = (telephone?: string) => NouvelleCommandeSchema.safeParse({ ...ok, ...mode, paiement, telephone });
      expect(lire('77 123 45 67').data?.telephone).toBe('+221771234567');
      expect([lire(), lire(' ')].map((r) => r.error!.issues[0]!.message)).toEqual(Array(2).fill('Écrivez votre numéro de téléphone.'));
    }
  });
  it('rend toujours autant de stock qu’il en a retiré', () => {
    expect((PASSAGES.PAIEMENT_ATTENDU.A_VERIFIER ?? 0) + (PASSAGES.A_VERIFIER.ANNULEE ?? 0)).toBe(0);
    expect((PASSAGES.NOUVELLE.CONFIRMEE ?? 0) + (PASSAGES.CONFIRMEE.ANNULEE ?? 0)).toBe(0);
    expect((PASSAGES.PAIEMENT_ATTENDU.A_VERIFIER ?? 0) + (PASSAGES.A_VERIFIER.CONFIRMEE ?? 0) + (PASSAGES.CONFIRMEE.ANNULEE ?? 0)).toBe(0);
  });
});

describe('dernier jour d’une promo', () => {
  it('est obligatoire, et jamais passé ; aujourd’hui convient', () => {
    const jour = '2026-12-24';
    expect(['', null, undefined, '24/12/2026', '20266-12-31'].map((f) => erreurFin(f, jour))).toEqual(Array(5).fill('Choisissez le dernier jour de la promo.'));
    expect(erreurFin('2026-12-23', jour)).toBe('Choisissez aujourd’hui ou une date à venir.');
    expect([erreurFin('2026-12-24', jour), erreurFin('2027-01-01', jour)]).toEqual([null, null]);
  });
  it('suit l’heure de Dakar, quel que soit le fuseau de l’appareil', () => {
    // À Paris, il est déjà minuit trente le 25.
    expect(jourDakar(new Date('2026-12-25T00:30:00+01:00'))).toBe('2026-12-24');
    const p = { prix: 10000, prixPromo: 8000, promoFin: finDeJournee('2026-12-24') };
    expect([prixActif(p, new Date('2026-12-24T23:59:59.999Z')), prixActif(p, new Date('2026-12-25T00:00:00Z'))]).toEqual([8000, 10000]);
  });
  it('se choisit en un toucher : aujourd’hui compte', () => {
    const jours = (d: string) => finsRapides(new Date(d)).map((x) => x.jour);
    expect(finsRapides(new Date('2026-12-24T23:50:00Z'))).toEqual([{ nom: '3 jours', jour: '2026-12-26' }, { nom: '7 jours', jour: '2026-12-30' }, { nom: 'Fin du mois', jour: '2026-12-31' }]);
    expect(jours('2026-12-31T08:00:00Z')).toEqual(['2027-01-02', '2027-01-06', '2026-12-31']);
    expect(jours('2028-02-10T08:00:00Z')).toEqual(['2028-02-12', '2028-02-16', '2028-02-29']);
  });
  it('la demande de promo l’exige', () => {
    const lire = (p: object) => { const r = PromoSchema.safeParse({ produits: ['a'], pourcentage: 20, ...p }); return r.success ? r.data : r.error.issues.map((i) => [i.path.join('.'), i.message]); };
    for (const fin of [undefined, null, '']) expect(lire({ fin })).toEqual([['fin', 'Choisissez le dernier jour de la promo.']]);
    expect(lire({ fin: '2026-12-31' })).toEqual({ produits: ['a'], pourcentage: 20, fin: '2026-12-31' });
  });
});
