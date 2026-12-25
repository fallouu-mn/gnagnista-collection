import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Statistiques, VisiteuseDetail, VisiteuseResume } from '@gnagnista/shared';
import { lancerTaches } from '../src/services/taches';
import { appareilDe, estRobot, provenanceDe, SUR_30_JOURS } from '../src/services/visites';
import { connecter, creerArticle, creerCategorie, creerMonde, type Monde, TELEPHONE } from './outils/monde';

const JOUR = 86_400_000;
let m: Monde;
let robe: Awaited<ReturnType<typeof creerArticle>>;
beforeAll(async () => {
  m = await creerMonde();
  m.horloge.regler(new Date('2027-05-10T12:00:00Z'));
  robe = await creerArticle(m.base, { nom: 'Robe Awa', categorieId: (await creerCategorie(m.base, 'Robes')).id, prix: 15000 });
});
afterAll(() => m.fermer());

type Evenement = { action: string; detail?: string; produitId?: string; date?: string };
const envoyer = (visiteuse: string, evenements: Evenement[], { provenance, ...appel }: { provenance?: string; cookie?: string; entetes?: Record<string, string> } = {}) =>
  m.appeler('/api/events', {
    methode: 'POST', ...appel,
    corps: { visiteuse, provenance, evenements: evenements.map((e, i) => ({ date: new Date(m.ctx.maintenant().getTime() - (evenements.length - i) * 1000).toISOString(), ...e })) },
  });
const stats = async (jours: number) => (await (await connecter(m))<Statistiques>('GET', `/stats?jours=${jours}`)).corps;

describe('réception', () => {
  it('range les actions dans l’ordre et rattache la commande', async () => {
    const c = await m.appeler('/api/orders', { methode: 'POST', corps: { mode: 'LIVRAISON', prenom: 'Test', telephone: '771234567', quartier: 'Test', paiement: null, totalVu: 15000, lignes: [{ varianteId: robe.taille('M'), quantite: 1 }] } });
    const r = await envoyer('visiteuse-1', [
      { action: 'PAGE', detail: 'Accueil' }, { action: 'RECHERCHE', detail: 'robe' }, { action: 'PRODUIT_VU', produitId: robe.id }, { action: 'PANIER_AJOUT', produitId: robe.id, detail: 'Taille M' },
      { action: 'WHATSAPP_OUVERT', detail: c.corps.reference }, { action: 'PRODUIT_VU', produitId: 'article-disparu' },
    ], { provenance: 'tiktok' });
    expect(r.statut).toBe(204);
    const admin = await connecter(m);
    const { corps: v } = await admin<VisiteuseDetail>('GET', '/visitors/visiteuse-1');
    expect(v).toMatchObject({ id: 'visiteuse-1', numero: 1, provenance: 'TikTok', appareil: 'telephone', panierSansCommande: false });
    expect(v.evenements.map((e) => e.action)).toEqual(['PAGE', 'RECHERCHE', 'PRODUIT_VU', 'PANIER_AJOUT', 'WHATSAPP_OUVERT', 'PRODUIT_VU']);
    expect(v.evenements[2]!.produit).toEqual({ nom: 'Robe Awa', slug: 'robe-awa' });
    expect(v.evenements[4]!.commande).toEqual({ id: expect.any(String), reference: c.corps.reference });
    // Une autre visiteuse ne peut pas s'attribuer cette commande.
    await envoyer('visiteuse-x', [{ action: 'WHATSAPP_OUVERT', detail: c.corps.reference }]);
    expect((await admin<VisiteuseDetail>('GET', '/visitors/visiteuse-x')).corps.evenements[0]!.commande).toBeNull();
    await m.base.visitor.delete({ where: { id: 'visiteuse-x' } });
  });
  it('ignore les robots et la vendeuse connectée', async () => {
    const page = [{ action: 'PAGE' }];
    for (const robot of ['Googlebot/2.1 (+http://www.google.com/bot.html)', 'WhatsApp/2.24', 'facebookexternalhit/1.1', 'curl/8.1']) {
      expect((await envoyer('visiteuse-robot', page, { entetes: { 'User-Agent': robot } })).statut).toBe(204);
    }
    const { cookie } = await connecter(m);
    expect((await envoyer('visiteuse-gnagna', page, { cookie })).statut).toBe(204);
    expect(await m.base.visitor.count()).toBe(1);
    expect(estRobot(undefined)).toBe(true);
    for (const vraie of [TELEPHONE, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Snapchat/13.0', 'Mozilla/5.0 (Linux; Android 14) Chrome/140 Mobile Safari/537.36 musical_ly_2024 BytedanceWebview/d8a21c6']) {
      expect(estRobot(vraie)).toBe(false);
    }
  });
  it('reconnaît l’appareil et range la provenance dans une liste courte', () => {
    expect([TELEPHONE, 'Mozilla/5.0 (iPad; CPU OS 17_0)', 'Mozilla/5.0 (Linux; Android 13; SM-X200) Safari', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'].map(appareilDe)).toEqual(['telephone', 'tablette', 'tablette', 'ordinateur']);
    expect(['', undefined, 'TIKTOK', 'www.google.sn', 'l.instagram.com', '<script>'].map(provenanceDe)).toEqual(['direct', 'direct', 'TikTok', 'Google', 'Instagram', 'Autre']);
  });
  it('recale une horloge fausse sans changer l’ordre', async () => {
    await envoyer('visiteuse-horloge', [{ action: 'PAGE', date: '2031-01-01T00:00:00.000Z' }, { action: 'FILTRE', date: '2031-01-01T00:00:05.000Z' }]);
    const e = await m.base.visitorEvent.findMany({ where: { visiteuseId: 'visiteuse-horloge' }, orderBy: { date: 'asc' } });
    expect(e.map((x) => x.action)).toEqual(['PAGE', 'FILTRE']);
    expect(e[1]!.date.getTime() - e[0]!.date.getTime()).toBe(5000);
    expect(Math.abs(e[1]!.date.getTime() - m.ctx.maintenant().getTime())).toBeLessThan(5000);
    await m.base.visitor.delete({ where: { id: 'visiteuse-horloge' } });
  });
  it('refuse un envoi mal fait, et n’enregistre aucune adresse IP', async () => {
    expect((await envoyer('visiteuse-2', [{ action: 'PIRATAGE' }])).statut).toBe(400);
    expect((await envoyer('visiteuse-2', Array.from({ length: 51 }, () => ({ action: 'PAGE' })))).statut).toBe(400);
    const colonnes = await m.base.$queryRaw<{ column_name: string }[]>`SELECT column_name::text FROM information_schema.columns WHERE table_name IN ('visitors', 'visitor_events', 'orders')`;
    expect(colonnes.map((c) => c.column_name).filter((c) => /ip$|adresse|position|latitude|agent/.test(c))).toEqual([]);
  });
});

describe('chiffres et journal', () => {
  it('compte, cumule, compare à la période d’avant, puis efface le détail après 30 jours', async () => {
    // Hier et aujourd'hui, avec la visiteuse 1 déjà venue de TikTok.
    await envoyer('visiteuse-3', [{ action: 'PRODUIT_VU', produitId: robe.id }, { action: 'PRODUIT_VU', produitId: robe.id }, { action: 'PANIER_AJOUT', produitId: robe.id }], { provenance: 'snapchat' });
    const admin = await connecter(m);
    const lister = async (q: string) => (await admin<{ visiteuses: VisiteuseResume[] }>('GET', `/visitors${q}`)).corps.visiteuses.map((v) => v.id);
    expect(await lister('?panierSansCommande=1')).toEqual(['visiteuse-3']);
    expect(await lister('?provenance=TikTok')).toEqual(['visiteuse-1']);
    expect(await lister('?jour=2027-05-10')).toHaveLength(2);
    expect(await lister('?jour=2027-05-09')).toEqual([]);

    const attendu = {
      jours: 1, visiteuses: 2, precedentes: 0, parJour: [{ jour: '2027-05-10', visiteuses: 2 }], parcours: { produitVu: 2, panier: 2, whatsapp: 1 },
      provenances: expect.arrayContaining([{ nom: 'TikTok', visiteuses: 1 }, { nom: 'Snapchat', visiteuses: 1 }]), produits: [{ id: robe.id, nom: 'Robe Awa', vues: 3, ajouts: 2, commandes: 1 }],
    };
    expect(await stats(1)).toEqual(attendu);
    await lancerTaches(m.ctx);
    await lancerTaches(m.ctx);
    expect(await stats(1)).toEqual(attendu);
    const cumul = async () => (await m.base.dailyStat.findMany({ where: { provenance: { not: SUR_30_JOURS } }, orderBy: { provenance: 'asc' } })).map((l) => [l.jour.toISOString().slice(0, 10), l.provenance, l.visiteuses, l.produitsVus, l.ajoutsPanier, l.whatsapp]);
    const total = [['2027-05-10', 'Snapchat', 1, 1, 1, 0], ['2027-05-10', 'TikTok', 1, 1, 1, 1]];
    expect(await cumul()).toEqual(total);

    // Une semaine plus tard : ces visites sont dans la période d'avant.
    m.horloge.avancer(JOUR);
    await lancerTaches(m.ctx);
    m.horloge.avancer(6 * JOUR);
    await envoyer('visiteuse-4', [{ action: 'PAGE' }]);
    const semaine = await stats(7);
    expect([semaine.visiteuses, semaine.precedentes, semaine.parJour.length, semaine.parJour.at(-1)]).toEqual([1, 2, 7, { jour: '2027-05-17', visiteuses: 1 }]);
    expect((await stats(30)).visiteuses).toBe(3);

    // Plus de 30 jours après : le détail est effacé, le total reste, la commande aussi.
    m.horloge.avancer(24 * JOUR);
    await lancerTaches(m.ctx);
    await lancerTaches(m.ctx);
    expect((await m.base.visitor.findMany()).map((v) => v.id)).toEqual(['visiteuse-4']);
    expect((await cumul()).filter((l) => l[0] === '2027-05-10')).toEqual(total);
    expect([await m.base.order.count(), await m.base.order.count({ where: { visiteuseId: null } })]).toEqual([1, 1]);
    expect((await stats(30)).precedentes).toBe(2);
    expect((await (await connecter(m))('GET', '/visitors/visiteuse-1')).corps.erreur.message).toBe('Cette visite a été effacée.');
  });
  it('compte une fidèle une seule fois sur 7 et 30 jours, et compare juste après l’effacement du détail', async () => {
    await m.base.visitor.deleteMany();
    await m.base.dailyStat.deleteMany();
    m.horloge.regler(new Date('2028-01-01T12:00:00Z'));
    // 45 jours : la fidèle vient tous les 3 jours, l'ancienne une fois au début, la nouvelle deux fois à la fin.
    for (let jour = 1; jour <= 45; jour++) {
      if (jour % 3 === 0) await envoyer('la-fidele', [{ action: 'PRODUIT_VU', produitId: robe.id }, { action: 'PANIER_AJOUT', produitId: robe.id }], { provenance: 'tiktok' });
      if (jour === 2) await envoyer('l-ancienne', [{ action: 'PAGE' }]);
      if (jour >= 44) await envoyer('la-nouvelle', [{ action: 'PRODUIT_VU', produitId: robe.id }], { provenance: 'snapchat' });
      await lancerTaches(m.ctx);
      if (jour < 45) m.horloge.avancer(JOUR);
    }
    const [semaine, mois] = [await stats(7), await stats(30)];
    // 7 jours : 39 à 45. Avant : 32 à 38, où seule la fidèle est venue, les jours 33 et 36.
    expect([semaine.visiteuses, semaine.precedentes, semaine.parcours]).toEqual([2, 1, { produitVu: 2, panier: 1, whatsapp: 0 }]);
    expect(semaine.parJour.map((j) => j.visiteuses)).toEqual([1, 0, 0, 1, 0, 1, 2]);
    // 30 jours : 16 à 45. Avant : jusqu'au jour 15, avec la fidèle et l'ancienne, dont le détail est en partie effacé.
    expect([mois.visiteuses, mois.precedentes]).toEqual([2, 2]);
    expect(mois.provenances).toEqual(expect.arrayContaining([{ nom: 'TikTok', visiteuses: 1 }, { nom: 'Snapchat', visiteuses: 1 }]));
    expect(await m.base.visitor.count({ where: { id: 'l-ancienne' } })).toBe(0);
  });
});
