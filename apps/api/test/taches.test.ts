import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Alerte, CommandeAdmin, Statut } from '@gnagnista/shared';
import type { AlerteBoutique } from '../src/services/alertes';
import { signer } from '../src/services/cloudinary';
import { lancerTaches } from '../src/services/taches';
import { connecter, creerArticle, creerCategorie, creerMonde, type Monde, stockDe } from './outils/monde';

const HEURE = 3_600_000;
const JOUR = 24 * HEURE;
let m: Monde;
let robes: string;
/** Les appels reçus par le faux Cloudinary. */
const effaces: { url: string; corps: URLSearchParams }[] = [];
let reponse: () => Response = () => Response.json({ result: 'ok' });

beforeAll(async () => {
  m = await creerMonde({
    env: { CLOUDINARY_CLOUD_NAME: 'gc', CLOUDINARY_API_KEY: 'cle', CLOUDINARY_API_SECRET: 'secret' },
    reseau: async (url, init) => {
      if (String(url).endsWith('/usage')) return Response.json({ credits: { used_percent: 5 } });
      effaces.push({ url: String(url), corps: init!.body as URLSearchParams });
      return reponse();
    },
  });
  m.horloge.regler(new Date('2027-03-10T10:00:00Z'));
  robes = (await creerCategorie(m.base, 'Robes')).id;
});
afterAll(() => m.fermer());

const maintenant = () => m.ctx.maintenant();
const commande = (statut: Statut, age: number, plus: { varianteId?: string; retire?: number } = {}) => {
  const date = new Date(maintenant().getTime() - age);
  return m.base.order.create({
    data: {
      jeton: randomUUID(), prenom: 'Test', mode: 'RETRAIT', total: 15000, statut, creeLe: date, modifieLe: date, paiement: 'WAVE',
      lignes: { create: [{ nom: 'Robe du souvenir', taille: 'M', prixUnitaire: 15000, quantite: 1, ...plus }] },
    },
  });
};
const statutDe = async (id: string) => (await m.base.order.findUniqueOrThrow({ where: { id } })).statut;
const messages = async (type: AlerteBoutique) => (await m.base.notification.findMany({ where: { type }, orderBy: { creeLe: 'asc' } })).map((a) => a.message);

describe('tâches de l’heure', () => {
  it('annule les paiements oubliés après 24 heures, sans toucher au stock', async () => {
    const a = await creerArticle(m.base, { nom: 'Robe A', categorieId: robes, prix: 15000, stocks: { M: 4 } });
    const [vieille, recente] = [await commande('PAIEMENT_ATTENDU', 25 * HEURE, { varianteId: a.taille('M') }), await commande('PAIEMENT_ATTENDU', 23 * HEURE)];
    await lancerTaches(m.ctx);
    expect([await statutDe(vieille.id), await statutDe(recente.id), await stockDe(m.base, a.taille('M'))]).toEqual(['ANNULEE', 'PAIEMENT_ATTENDU', 4]);
    await m.base.order.deleteMany();
  });
  it('rappelle une seule fois un paiement non vérifié depuis 24 heures', async () => {
    const c = await commande('A_VERIFIER', 25 * HEURE);
    await commande('A_VERIFIER', HEURE);
    await lancerTaches(m.ctx);
    await lancerTaches(m.ctx);
    expect(await messages('PAIEMENT_A_VERIFIER')).toEqual([`Paiement à vérifier depuis plus de 24 heures : GNA-${String(c.numero).padStart(4, '0')}, 15 000 FCFA`]);
    await m.base.order.deleteMany();
  });
  it('prévient la veille de la fin d’une promo, puis de nouveau si elle est prolongée', async () => {
    const promo = (nom: string, promoFin: string, plus = {}) => creerArticle(m.base, { nom, categorieId: robes, prix: 9000, prixPromo: 7000, promoFin: new Date(promoFin), ...plus });
    const demain = await promo('Promo demain', '2027-03-11T23:59:59.999Z');
    await promo('Promo ce soir', '2027-03-10T23:59:59.999Z');
    await promo('Promo plus tard', '2027-03-12T23:59:59.999Z');
    await promo('Promo masquée', '2027-03-11T23:59:59.999Z', { statut: 'MASQUE' });
    await lancerTaches(m.ctx);
    await lancerTaches(m.ctx);
    expect(await messages('PROMO_BIENTOT_FINIE')).toEqual(['La promo finit demain : Promo demain']);
    await m.base.product.updateMany({ where: { nom: { in: ['Promo ce soir', 'Promo plus tard'] } }, data: { statut: 'MASQUE' } });
    await m.base.product.update({ where: { id: demain.id }, data: { promoFin: new Date('2027-03-20T23:59:59.999Z') } });
    m.horloge.avancer(9 * JOUR);
    await lancerTaches(m.ctx);
    expect(await messages('PROMO_BIENTOT_FINIE')).toHaveLength(2);
  });
  it('efface les sessions expirées, pas les autres', async () => {
    await connecter(m);
    const { id: adminId } = await m.base.adminUser.findFirstOrThrow();
    await m.base.session.create({ data: { id: 'vieille', adminId, expireLe: new Date(maintenant().getTime() - 1) } });
    await lancerTaches(m.ctx);
    expect((await m.base.session.findMany()).map((s) => s.id)).not.toContain('vieille');
    expect(await m.base.session.count()).toBe(1);
  });
  it('continue si une tâche échoue, sans rien recopier de personnel dans le journal', async () => {
    m.journal.length = 0;
    await m.base.$executeRawUnsafe('ALTER TABLE "notifications" RENAME TO "ailleurs"');
    await m.base.session.create({ data: { id: 'vieille', adminId: (await m.base.adminUser.findFirstOrThrow()).id, expireLe: new Date(0) } });
    await commande('A_VERIFIER', 25 * HEURE);
    await lancerTaches(m.ctx);
    await m.base.$executeRawUnsafe('ALTER TABLE "ailleurs" RENAME TO "notifications"');
    expect(await m.base.session.count({ where: { id: 'vieille' } })).toBe(0);
    // Les deux tâches qui créent une alerte ont échoué ; les sessions, plus loin dans la liste, sont bien effacées.
    expect(m.journal.flatMap((l) => JSON.parse(l).tache ?? [])).toEqual(['rappelerPaiements', 'annoncerFinsDePromo']);
    await m.base.order.deleteMany();
  });
});

describe('corbeille de 30 jours', () => {
  const jeter = (nom: string, jours: number, photos?: string[]) => creerArticle(m.base, {
    nom, categorieId: robes, prix: 15000, statut: 'ARCHIVE', archiveLe: new Date(maintenant().getTime() - jours * JOUR), photos, stocks: { M: 3 },
  });
  const existe = async (id: string) => (await m.base.product.count({ where: { id } })) === 1;

  it('efface l’article et ses photos, et les anciennes commandes restent lisibles', async () => {
    const [vieux, recent] = [await jeter('Robe du souvenir', 31, ['gnagnista/vieux', '/photos/site.jpg']), await jeter('Robe récente', 29)];
    const c = await commande('LIVREE', 40 * JOUR, { varianteId: vieux.taille('M'), retire: 1 });
    effaces.length = 0;
    await lancerTaches(m.ctx);
    await lancerTaches(m.ctx);
    expect([await existe(vieux.id), await existe(recent.id)]).toEqual([false, true]);
    expect(effaces.map((e) => [e.url, e.corps.get('public_id')])).toEqual([['https://api.cloudinary.com/v1_1/gc/image/destroy', 'gnagnista/vieux']]);
    const { corps } = effaces[0]!;
    expect(corps.get('signature')).toBe(signer({ invalidate: 'true', public_id: 'gnagnista/vieux', timestamp: corps.get('timestamp')! }, 'secret'));
    expect([...corps.values()]).not.toContain('secret');

    const admin = await connecter(m);
    const lue = await admin<CommandeAdmin>('GET', `/orders/${c.id}`);
    expect(lue.corps.lignes).toEqual([expect.objectContaining({ varianteId: null, nom: 'Robe du souvenir', taille: 'M', prixUnitaire: 15000, quantite: 1, photo: null })]);
    expect(lue.corps.total).toBe(15000);
  });
  it('garde un article encore dans une commande ouverte', async () => {
    const p = await jeter('Robe commandée', 31);
    const c = await commande('CONFIRMEE', 40 * JOUR, { varianteId: p.taille('M'), retire: 1 });
    await lancerTaches(m.ctx);
    expect(await existe(p.id)).toBe(true);
    await m.base.order.update({ where: { id: c.id }, data: { statut: 'LIVREE' } });
    await lancerTaches(m.ctx);
    expect(await existe(p.id)).toBe(false);
  });
  it('réessaie plus tard si Cloudinary ne répond pas, et n’efface jamais une photo utilisée ailleurs', async () => {
    const p = await jeter('Robe en panne', 31, ['gnagnista/panne']);
    for (const panne of [() => { throw new Error('réseau'); }, () => Response.json({ error: {} }, { status: 500 }), () => new Response('<html>')]) {
      reponse = panne;
      await lancerTaches(m.ctx);
      expect(await existe(p.id)).toBe(true);
    }
    reponse = () => Response.json({ result: 'not found' });
    await lancerTaches(m.ctx);
    expect(await existe(p.id)).toBe(false);

    effaces.length = 0;
    const partage = await jeter('Robe copiée', 31, ['gnagnista/copie', 'gnagnista/categorie', 'gnagnista/accueil']);
    await creerArticle(m.base, { nom: 'La copie', categorieId: robes, prix: 1, photos: ['gnagnista/copie'] });
    await m.base.category.update({ where: { id: robes }, data: { imageId: 'gnagnista/categorie' } });
    const accueil = { videos: [{ id: 'v', affiche: 'gnagnista/accueil', lien: null }], phrases: [] };
    await m.base.siteSettings.upsert({ where: { id: 1 }, update: { accueil }, create: { id: 1, accueil } });
    await lancerTaches(m.ctx);
    expect([await existe(partage.id), effaces]).toEqual([false, []]);
  });
});

describe('alertes dans l’admin', () => {
  it('liste les plus récentes d’abord et les marque comme lues', async () => {
    const admin = await connecter(m);
    const lister = async () => (await admin<{ alertes: Alerte[] }>('GET', '/notifications')).corps.alertes;
    const avant = await lister();
    expect(avant.length).toBeGreaterThanOrEqual(2);
    expect(Object.keys(avant[0]!).sort()).toEqual(['commandeId', 'creeLe', 'id', 'lue', 'message', 'produitId', 'type']);
    expect(avant.map((a) => a.creeLe)).toEqual(avant.map((a) => a.creeLe).sort().reverse());
    expect((await admin('POST', '/notifications/read', { ids: [avant[1]!.id] })).statut).toBe(204);
    expect((await lister()).filter((a) => a.lue).map((a) => a.id)).toEqual([avant[1]!.id]);
    await admin('POST', '/notifications/read', { toutes: true });
    expect((await lister()).every((a) => a.lue)).toBe(true);
    expect((await admin('POST', '/notifications/read', {})).statut).toBe(400);
  });
});
