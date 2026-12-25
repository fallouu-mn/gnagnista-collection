import type { CommandeAdmin, VisiteuseDetail } from '@gnagnista/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connecter, creerArticle, creerCategorie, creerMonde, type Monde } from './outils/monde';

let m: Monde;
let robe: Awaited<ReturnType<typeof creerArticle>>;
beforeAll(async () => {
  m = await creerMonde();
  robe = await creerArticle(m.base, { nom: 'Robe Awa', categorieId: (await creerCategorie(m.base, 'Robes')).id, prix: 15000 });
});
afterAll(() => m.fermer());

const envoyer = (visiteuse: string, evenements: { action: string; detail?: string; produitId?: string }[]) => m.appeler('/api/events', {
  methode: 'POST', corps: { visiteuse, evenements: evenements.map((e) => ({ date: m.ctx.maintenant().toISOString(), ...e })) },
});

describe('effacer les informations d’une cliente', () => {
  it('enlève ses informations et tout lien avec sa visite, et rien ne revient', async () => {
    const corps = { mode: 'LIVRAISON', prenom: 'Prénom-Secret', telephone: '771234567', quartier: 'Quartier-Secret', paiement: null, totalVu: 15000, lignes: [{ varianteId: robe.taille('M'), quantite: 1 }] };
    const { reference, jeton } = (await m.appeler('/api/orders', { methode: 'POST', corps })).corps;
    const actions = [{ action: 'PANIER_AJOUT', produitId: robe.id, detail: 'Taille M' }, { action: 'WHATSAPP_OUVERT', detail: reference }];
    await envoyer('visiteuse-efface', actions);
    await envoyer('visiteuse-autre', [{ action: 'WHATSAPP_OUVERT', detail: reference }]);
    const admin = await connecter(m);
    const [{ id }] = (await admin<{ commandes: CommandeAdmin[] }>('GET', `/orders?q=${reference}`)).corps.commandes as [CommandeAdmin];
    const effacer = () => admin<CommandeAdmin>('POST', `/orders/${id}/effacer-cliente`);
    // Pas tant que la commande est en cours.
    for (const statut of ['CONFIRMEE', 'LIVREE']) {
      expect((await effacer()).statut).toBe(409);
      await admin('POST', `/orders/${id}/statut`, { statut });
    }
    const { corps: avis } = await admin('POST', '/testimonials', { nom: 'Prénom-Secret', message: 'Texte de test', commandeId: id });
    const avant = await m.base.order.findUniqueOrThrow({ where: { id } });
    expect(avant).toMatchObject({ prenom: 'Prénom-Secret', visiteuseId: 'visiteuse-efface' });

    const r = await effacer();
    expect([r.statut, r.corps]).toEqual([200, expect.objectContaining({ reference, prenom: null, telephone: null, quartier: null, statut: 'LIVREE', total: 15000, creeLe: avant.creeLe.toISOString() })]);
    expect(r.corps.lignes).toMatchObject([{ nom: 'Robe Awa', taille: 'M', prixUnitaire: 15000, quantite: 1 }]);
    const apres = await m.base.order.findUniqueOrThrow({ where: { id } });
    expect(apres).toEqual({ ...avant, prenom: null, telephone: null, quartier: null, visiteuseId: null, modifieLe: expect.any(Date) });
    // Son téléphone renvoie les mêmes actions en retard.
    await envoyer('visiteuse-efface', actions);
    expect(await m.base.order.findUniqueOrThrow({ where: { id } })).toEqual(apres);
    expect(await m.base.visitorEvent.count({ where: { OR: [{ commandeId: id }, { detail: reference }] } })).toBe(0);
    expect((await admin<VisiteuseDetail>('GET', '/visitors/visiteuse-efface')).corps).toMatchObject({ panierSansCommande: false });
    // L'avis reste, sans lien, et ne peut pas être relié.
    expect(await m.base.testimonial.findUniqueOrThrow({ where: { id: avis.id } })).toMatchObject({ nom: 'Prénom-Secret', commandeId: null });
    expect((await admin('PATCH', `/testimonials/${avis.id}`, { commandeId: id })).statut).toBe(400);
    // Elle ne se retrouve plus par son prénom, mais par sa référence. Répéter ne casse rien.
    expect((await admin('GET', '/orders?q=secret')).corps.commandes).toEqual([]);
    expect((await admin('GET', `/orders?q=${reference}`)).corps.commandes).toHaveLength(1);
    expect((await effacer()).statut).toBe(200);
    expect((await m.appeler(`/api/orders/${reference}`, { jeton })).corps).toMatchObject({ statut: 'LIVREE', total: 15000 });
    expect((await admin('POST', '/orders/inconnue/effacer-cliente')).statut).toBe(404);
    expect(m.journal.join()).not.toContain('Secret');
  });
  it('une commande annulée puis effacée ne se rouvre plus', async () => {
    const admin = await connecter(m);
    const { id } = await m.base.order.create({ data: { jeton: 'jeton-annule', prenom: 'Test', mode: 'RETRAIT', total: 1000, statut: 'ANNULEE' } });
    expect((await admin('POST', `/orders/${id}/effacer-cliente`)).statut).toBe(200);
    const r = await admin('POST', `/orders/${id}/statut`, { statut: 'NOUVELLE' });
    expect([r.statut, r.corps.erreur.code]).toEqual([409, 'PASSAGE_REFUSE']);
  });
});
