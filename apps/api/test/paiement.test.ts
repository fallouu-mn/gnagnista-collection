import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CommandeCreee, CommandeSuivie, ErreurContrat, Moyen } from '@gnagnista/shared';
import { demanderLien, type FournisseurLien } from '../src/paiement/fournisseur';
import { creerOrange } from '../src/paiement/orange';
import { creerArticle, creerCategorie, creerMonde, type Monde, stockDe } from './outils/monde';

let m: Monde;
let robe: Awaited<ReturnType<typeof creerArticle>>;
let lienOrange: FournisseurLien['creerLien'] = async () => null;

beforeAll(async () => {
  m = await creerMonde({ orange: { creerLien: (d, s) => lienOrange(d, s) } });
  const { id } = await creerCategorie(m.base, 'Robes');
  robe = await creerArticle(m.base, { nom: 'Robe Awa', categorieId: id, prix: 15000, stocks: { M: 40, S: 1, L: 3 } });
  await m.base.siteSettings.create({ data: { id: 1 } });
});
afterAll(() => m.fermer());

const payer = async (paiement: Moyen, taille = 'M', quantite = 1) => {
  m.horloge.avancer(3_700_000);
  const r = await m.appeler<CommandeCreee>('/api/orders', {
    methode: 'POST', corps: { mode: 'LIVRAISON', prenom: 'Cliente test', telephone: '771234567', quartier: 'Quartier test', paiement, totalVu: 15000 * quantite, lignes: [{ varianteId: robe.taille(taille), quantite }] },
  });
  expect(r.statut).toBe(201);
  return r.corps;
};
const agir = <T = ErreurContrat>(c: CommandeCreee, action: 'capture' | 'abandon', jeton: string | undefined = c.jeton) =>
  m.appeler<T>(`/api/orders/${c.reference}/${action}`, { methode: 'POST', jeton });
const suivre = (c: CommandeCreee) => m.appeler<CommandeSuivie>(`/api/orders/${c.reference}`, { jeton: c.jeton });

describe('choix du mode', () => {
  it('reste en mode manuel sans compte marchand, sans réserver ni prévenir', async () => {
    for (const moyen of ['WAVE', 'ORANGE_MONEY'] as const) {
      const c = await payer(moyen);
      expect(c.whatsappUrl).toBeNull();
      expect(c.paiement).toEqual({ mode: 'manuel', moyen, montant: 15000, beneficiaire: 'Gnagna Diouf', numero: '78 365 59 83' });
      expect((await suivre(c)).corps).toEqual({ reference: c.reference, statut: 'PAIEMENT_ATTENDU', total: 15000, paiement: c.paiement });
    }
    expect(await stockDe(m.base, robe.taille('M'))).toBe(40);
    expect(await m.base.notification.count()).toBe(0);
  });
  it('ouvre Wave avec le montant exact dès que le lien est dans les réglages', async () => {
    await m.base.siteSettings.update({ where: { id: 1 }, data: { lienWave: 'https://pay.wave.com/m/test/c/sn/' } });
    expect((await payer('WAVE', 'M', 2)).paiement).toMatchObject({ mode: 'lien', url: 'https://pay.wave.com/m/test/c/sn/?amount=30000' });
    await m.base.siteSettings.update({ where: { id: 1 }, data: { lienWave: null } });
  });
  it('utilise le lien d’Orange s’il existe, et le mode manuel si Orange échoue', async () => {
    let recu: unknown;
    lienOrange = async (d) => { recu = d; return 'https://orange.test/lien'; };
    const c = await payer('ORANGE_MONEY');
    expect(c.paiement).toMatchObject({ mode: 'lien', url: 'https://orange.test/lien' });
    expect(recu).toEqual({ reference: c.reference, montant: 15000 });
    lienOrange = async () => { throw new Error('refus'); };
    expect((await payer('ORANGE_MONEY')).paiement).toMatchObject({ mode: 'manuel' });
    lienOrange = async () => null;
  });
  it('coupe un fournisseur trop lent, et refuse un lien qui n’est pas en https', async () => {
    const demande = { reference: 'GNA-0001', montant: 1 };
    let coupe = false;
    const lent: FournisseurLien = { creerLien: (_d, signal) => new Promise(() => signal.addEventListener('abort', () => { coupe = true; })) };
    expect([await demanderLien(lent, demande, 30), coupe]).toEqual([null, true]);
    for (const lien of ['http://orange.test', 'javascript:alert(1)', 'nimporte']) expect(await demanderLien({ creerLien: async () => lien }, demande)).toBeNull();
    expect(await creerOrange(null).creerLien(demande, AbortSignal.timeout(100))).toBeNull();
  });
});

describe('jeton', () => {
  it('répond la même erreur 404 pour un mauvais jeton, sans jeton ou une référence inconnue', async () => {
    const c = await payer('WAVE');
    const autre = await payer('WAVE');
    const reponses = await Promise.all([
      m.appeler(`/api/orders/${c.reference}`), m.appeler(`/api/orders/${c.reference}`, { jeton: autre.jeton }), m.appeler('/api/orders/GNA-9999', { jeton: c.jeton }),
      m.appeler(`/api/orders/${c.reference.replace('GNA-', 'GNA-0')}`, { jeton: c.jeton }), m.appeler('/api/orders/42', { jeton: c.jeton }),
      agir(c, 'capture', 'faux'), agir(c, 'abandon', 'faux'),
    ]);
    for (const r of reponses) expect([r.statut, r.corps]).toEqual([404, { erreur: { code: 'INTROUVABLE', message: 'Cette commande n’existe pas.' } }]);
    expect((await suivre(c)).corps.statut).toBe('PAIEMENT_ATTENDU');
  });
});

describe('message WhatsApp envoyé', () => {
  const envoiDe = async (c: CommandeCreee) => (await m.base.order.findUniqueOrThrow({ where: { numero: Number(c.reference.slice(4)) } }));
  it('retient la première réponse, sans toucher à la date de la commande', async () => {
    const c = await payer('WAVE');
    const tot = await m.appeler<ErreurContrat>(`/api/orders/${c.reference}/envoye`, { methode: 'POST', jeton: c.jeton });
    expect([tot.statut, tot.corps.erreur.code]).toEqual([409, 'PASSAGE_REFUSE']);
    await agir(c, 'capture');
    const avant = await envoiDe(c);
    expect(avant.envoiConfirmeLe).toBeNull();
    m.horloge.avancer(60_000);
    expect((await m.appeler(`/api/orders/${c.reference}/envoye`, { methode: 'POST', jeton: 'faux' })).statut).toBe(404);
    expect((await m.appeler(`/api/orders/${c.reference}/envoye`, { methode: 'POST', jeton: c.jeton })).statut).toBe(204);
    const { envoiConfirmeLe, modifieLe } = await envoiDe(c);
    expect(Math.abs(envoiConfirmeLe!.getTime() - m.ctx.maintenant().getTime())).toBeLessThan(5000);
    expect(modifieLe).toEqual(avant.modifieLe);
    m.horloge.avancer(60_000);
    await m.appeler(`/api/orders/${c.reference}/envoye`, { methode: 'POST', jeton: c.jeton });
    expect((await envoiDe(c)).envoiConfirmeLe).toEqual(envoiConfirmeLe);
  });
});

describe('capture et abandon', () => {
  it('ne retire le stock qu’une fois, même avec des captures envoyées en même temps', async () => {
    const avant = await stockDe(m.base, robe.taille('M'));
    const c = await payer('WAVE', 'M', 2);
    const reponses = await Promise.all([1, 2, 3].map(() => agir<{ whatsappUrl: string }>(c, 'capture')));
    reponses.push(await agir(c, 'capture'));
    expect(reponses.map((r) => r.statut)).toEqual([200, 200, 200, 200]);
    expect(new Set(reponses.map((r) => r.corps.whatsappUrl)).size).toBe(1);
    expect(new URL(reponses[0]!.corps.whatsappUrl).searchParams.get('text')).toContain('*Payé par Wave*');
    expect(await stockDe(m.base, robe.taille('M'))).toBe(avant - 2);
    const alertes = await m.base.notification.findMany({ where: { commande: { jeton: { not: '' }, numero: Number(c.reference.slice(4)) } } });
    expect(alertes.map((a) => [a.type, a.message])).toEqual([['PAIEMENT_A_VERIFIER', `Paiement Wave à vérifier : ${c.reference}, 30 000 FCFA`]]);
  });
  it('accepte une capture même si une taille vient de partir, et dit laquelle à la vendeuse', async () => {
    const c = await payer('ORANGE_MONEY', 'L', 3);
    await m.base.variant.update({ where: { id: robe.taille('L') }, data: { stock: 1 } });
    expect((await agir(c, 'capture')).statut).toBe(200);
    expect((await suivre(c)).corps.statut).toBe('A_VERIFIER');
    expect(await stockDe(m.base, robe.taille('L'))).toBe(0);
    const messages = (await m.base.notification.findMany({ orderBy: { creeLe: 'desc' } })).map((a) => a.message);
    expect(messages).toContain(`Paiement Orange Money à vérifier : ${c.reference}, 45 000 FCFA. Attention, il manque : 2 x Robe Awa, taille L`);
    expect(messages).toContain('Épuisé : Robe Awa, taille L');
  });
  it('deux clientes paient la dernière pièce en même temps : une seule l’obtient', async () => {
    const [a, b] = [await payer('WAVE', 'S'), await payer('WAVE', 'S')];
    const reponses = await Promise.all([agir(a, 'capture'), agir(b, 'capture')]);
    expect(reponses.map((r) => r.statut)).toEqual([200, 200]);
    expect(await stockDe(m.base, robe.taille('S'))).toBe(0);
    const lignes = await m.base.orderItem.findMany({ where: { varianteId: robe.taille('S') } });
    expect(lignes.map((l) => l.retire).sort()).toEqual([0, 1]);
  });
  it('abandonne une commande qui attend son paiement, et rien d’autre', async () => {
    const c = await payer('WAVE');
    expect((await agir(c, 'abandon')).statut).toBe(204);
    const refus = [await agir(c, 'abandon'), await agir(c, 'capture')];
    expect(refus.map((r) => [r.statut, r.corps.erreur.code])).toEqual([[409, 'PASSAGE_REFUSE'], [409, 'PASSAGE_REFUSE']]);
    const paye = await payer('WAVE');
    await agir(paye, 'capture');
    expect((await agir(paye, 'abandon')).corps.erreur.code).toBe('PASSAGE_REFUSE');
    expect((await suivre(paye)).corps.statut).toBe('A_VERIFIER');
  });
});
