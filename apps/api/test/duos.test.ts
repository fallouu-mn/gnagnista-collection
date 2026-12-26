/** « À porter à deux » : la vendeuse choisit, et la boutique ne reçoit que ce qui se vend encore. */
import { type ADeux, type ADeuxReglage, type ReglagesAdmin, VIDEOS_DEPART } from '@gnagnista/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connecter, creerArticle, creerCategorie, creerMonde, type Monde } from './outils/monde';

let m: Monde;
let admin: Awaited<ReturnType<typeof connecter>>;
let [rouge, marine] = [] as unknown as [Awaited<ReturnType<typeof creerArticle>>, Awaited<ReturnType<typeof creerArticle>>];
const lire = async () => (await m.appeler<ADeux>('/api/duos')).corps;
const noms = async () => (await lire()).duos.map((d) => d.nom);
const enregistrer = (aDeux: unknown) => admin<ReglagesAdmin>('PATCH', '/settings', { accueil: { videos: [], phrases: ['Bonjour'], aDeux } });
const reglage = (plus: Partial<ADeuxReglage> = {}): ADeuxReglage => ({
  visible: true, titre: 'Entre amies', phrase: '',
  duos: [{ nom: 'Rouge et marine', photo: 'gnagnista/duo', points: [{ x: 25, y: 42 }, { x: 70.5, y: 40 }], produits: [rouge.id, marine.id] }], ...plus,
});

beforeAll(async () => {
  m = await creerMonde({ env: { CLOUDINARY_CLOUD_NAME: 'gc', CLOUDINARY_API_KEY: '1', CLOUDINARY_API_SECRET: 's' } });
  admin = await connecter(m);
  const { id: categorieId } = await creerCategorie(m.base, 'Robes');
  rouge = await creerArticle(m.base, { nom: 'Robe rouge', categorieId, prix: 25000, prixPromo: 20000, stocks: { S: 1 } });
  marine = await creerArticle(m.base, { nom: 'Robe marine', categorieId, prix: 25000 });
});
afterAll(() => m.fermer());

describe('duos', () => {
  it('une base d’avant n’a aucun duo, et propose les textes de départ', async () => {
    await m.base.siteSettings.upsert({ where: { id: 1 }, update: { accueil: { videos: [], phrases: [] } }, create: { id: 1, accueil: { videos: [], phrases: [] } } });
    expect(await lire()).toEqual({ titre: 'À porter à deux', phrase: 'Deux articles qui vont bien ensemble. Prenez les deux, ou partagez avec votre amie.', duos: [] });
    expect((await admin<ReglagesAdmin>('GET', '/settings')).corps.accueil.aDeux).toMatchObject({ visible: true, duos: [] });
  });
  it('montre le duo avec sa photo, ses boutons et le prix du jour', async () => {
    expect((await enregistrer(reglage())).statut).toBe(200);
    const { titre, phrase, duos } = await lire();
    expect([titre, phrase, duos.length]).toEqual(['Entre amies', '', 1]);
    expect(duos[0]).toMatchObject({
      nom: 'Rouge et marine', photo: 'https://res.cloudinary.com/gc/image/upload/f_auto,q_auto/gnagnista/duo', points: [{ x: 25, y: 42 }, { x: 70.5, y: 40 }],
      produits: [{ id: rouge.id, prixActif: 20000, stockTotal: 1 }, { id: marine.id }],
    });
    // Un duo caché ne doit pas se lire dans les réglages publics.
    expect((await m.appeler('/api/settings')).corps.accueil).toEqual({ videos: VIDEOS_DEPART.map((v) => ({ ...v, lien: '/boutique' })), phrases: ['Bonjour'] });
  });
  it('garde l’identifiant de la photo quand le formulaire renvoie l’adresse affichée, et les duos quand il n’en parle pas', async () => {
    const { corps: r } = await admin<ReglagesAdmin>('GET', '/settings');
    await enregistrer(r.accueil.aDeux);
    await admin('PATCH', '/settings', { accueil: { videos: [], phrases: ['Bonsoir'] } });
    const { accueil } = await m.base.siteSettings.findUniqueOrThrow({ where: { id: 1 } });
    expect(accueil).toMatchObject({ phrases: ['Bonsoir'], aDeux: { titre: 'Entre amies', duos: [{ photo: 'gnagnista/duo' }] } });
  });
  it('disparaît quand un article est vendu, masqué ou à la corbeille, et revient tout seul', async () => {
    const { corps: vente } = await admin<{ venteId: string }>('POST', `/variants/${rouge.taille('S')}/vendu`);
    expect(await noms()).toEqual([]);
    // Dans l'admin, il est toujours là.
    expect((await admin<ReglagesAdmin>('GET', '/settings')).corps.accueil.aDeux.duos).toHaveLength(1);
    await admin('DELETE', `/ventes/${vente.venteId}`);
    expect(await noms()).toEqual(['Rouge et marine']);
    await admin('PATCH', `/products/${marine.id}`, { statut: 'MASQUE' });
    expect(await noms()).toEqual([]);
    await admin('PATCH', `/products/${marine.id}`, { statut: 'EN_LIGNE' });
    expect(await noms()).toEqual(['Rouge et marine']);
    await admin('DELETE', `/products/${marine.id}`);
    expect(await noms()).toEqual([]);
    await admin('POST', `/products/${marine.id}/restaurer`);
    await admin('PATCH', `/products/${marine.id}`, { statut: 'EN_LIGNE' });
    expect(await noms()).toEqual(['Rouge et marine']);
  });
  it('se cache avec l’interrupteur, et refuse un duo incomplet', async () => {
    await enregistrer(reglage({ visible: false }));
    expect(await noms()).toEqual([]);
    const [duo] = reglage().duos;
    for (const faux of [{ ...duo, nom: '' }, { ...duo, produits: [rouge.id, rouge.id] }, { ...duo, produits: [rouge.id] }]) expect((await enregistrer(reglage({ duos: [faux as never] }))).statut).toBe(400);
    expect((await enregistrer(reglage({ duos: [duo!, duo!, duo!] }))).statut).toBe(400);
    expect((await m.appeler('/api/admin/settings', { methode: 'PATCH', corps: { accueil: { videos: [], phrases: [], aDeux: reglage() } } })).statut).toBe(401);
  });
});
