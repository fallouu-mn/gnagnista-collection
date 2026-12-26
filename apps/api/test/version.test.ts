import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connecter, creerArticle, creerCategorie, creerMonde, type Monde, stockDe } from './outils/monde';

let m: Monde;
let admin: Awaited<ReturnType<typeof connecter>>;
let robes: string;
let dossier: string;
beforeAll(async () => {
  dossier = await mkdtemp(join(tmpdir(), 'gnagnista-version-'));
  await writeFile(join(dossier, 'index.html'), await readFile(new URL('../../web/index.html', import.meta.url), 'utf8'));
  m = await creerMonde({ dossierSite: dossier });
  m.horloge.regler(new Date('2027-03-10T10:00:00Z'));
  admin = await connecter(m);
  robes = (await creerCategorie(m.base, 'Robes')).id;
});
afterAll(async () => {
  await m.fermer();
  await rm(dossier, { recursive: true, force: true });
});

const numero = async () => (await m.appeler<{ version: number }>('/api/version')).corps.version;
/** Le numéro change-t-il pendant cette action ? */
const bouge = async (action: () => Promise<unknown>) => { const avant = await numero(); await action(); return (await numero()) !== avant; };

describe('numéro de version de la boutique', () => {
  it('ne se garde nulle part, n’écrit rien dans le journal, et accompagne chaque lecture', async () => {
    const lignes = m.journal.length;
    const r = await m.appeler<{ version: number }>('/api/version');
    expect([r.statut, r.entetes.get('cache-control')]).toEqual([200, 'no-store']);
    expect(m.journal).toHaveLength(lignes);
    for (const chemin of ['/products', '/categories', '/settings', '/duos', '/testimonials']) {
      const lu = await m.appeler(`/api${chemin}`);
      expect([chemin, lu.entetes.get('x-version'), lu.entetes.get('cache-control')]).toEqual([chemin, String(r.corps.version), 'no-cache']);
    }
    // Le navigateur garde une copie, mais redemande : le numéro doit revenir même quand rien n'a changé.
    const { entetes } = await m.appeler('/api/settings');
    const revue = await fetch(`${m.url}/api/settings`, { headers: { 'If-None-Match': entetes.get('etag')!, 'Cache-Control': 'max-age=0' } });
    expect([revue.status, revue.headers.get('x-version')]).toEqual([304, String(r.corps.version)]);
  });

  it('change avec tout ce que la vendeuse enregistre', async () => {
    const variantes = [{ taille: 'M', couleur: '', codeCouleur: null, stock: 3 }];
    let id = '';
    const fait: [string, () => Promise<{ statut: number; corps: { id?: string } }>][] = [
      ['article ajouté', () => admin('POST', '/products', { nom: 'Robe Awa', categorieId: robes, prix: 20000, statut: 'EN_LIGNE', medias: [{ type: 'PHOTO', cloudinaryId: '/photos/awa1.jpg', alt: '' }], variantes })],
      ['prix', () => admin('PATCH', `/products/${id}`, { prix: 21000 })],
      ['promo', () => admin('POST', '/promos', { produits: [id], pourcentage: 20, fin: '2090-01-05' })],
      ['masqué', () => admin('PATCH', `/products/${id}`, { statut: 'MASQUE' })],
      ['supprimé', () => admin('DELETE', `/products/${id}`)],
      ['remis', () => admin('POST', `/products/${id}/restaurer`, { statut: 'EN_LIGNE' })],
      ['catégorie', () => admin('POST', '/categories', { nom: 'Boubous' })],
      ['ordre', () => admin('POST', '/categories/ordre', { ids: [robes] })],
      ['réglage', () => admin('PATCH', '/settings', { seuilStock: 3 })],
      ['avis', () => admin('POST', '/testimonials', { nom: 'Essai', message: 'Texte d’essai', commandeId: null, accord: true, publie: true })],
    ];
    for (const [nom, action] of fait) {
      expect([nom, await bouge(async () => {
        const r = await action();
        expect([nom, r.statut < 300, r.corps]).toEqual([nom, true, r.corps]);
        if (nom === 'article ajouté') id = r.corps.id!;
      })]).toEqual([nom, true]);
    }
  });

  it('ne change pas pour une lecture, un refus, une connexion ou une visite', async () => {
    expect(await bouge(async () => {
      await admin('GET', '/products');
      expect((await admin('PATCH', '/products/inconnu', { prix: 1000 })).statut).toBe(404);
      expect((await admin('POST', '/categories', { nom: '' })).statut).toBe(400);
      expect((await m.appeler('/api/admin/products', { methode: 'POST', corps: {} })).statut).toBe(401);
      await admin('POST', '/notifications/read', { ids: [] });
      admin = await connecter(m);
      const evenements = [{ action: 'PAGE', date: m.ctx.maintenant().toISOString() }];
      await m.appeler('/api/events', { methode: 'POST', corps: { visiteuse: 'essai-12345', evenements } });
    })).toBe(false);
  });

  it('change quand une commande prend ou rend une pièce, pas quand elle commence', async () => {
    const robe = await creerArticle(m.base, { nom: 'Robe Sira', categorieId: robes, prix: 10000, stocks: { M: 2 } });
    let commande = { reference: '', jeton: '' };
    expect(await bouge(async () => {
      const r = await m.appeler<typeof commande>('/api/orders', {
        methode: 'POST', corps: { lignes: [{ varianteId: robe.taille('M'), quantite: 1 }], prenom: 'Test', telephone: '77 123 45 67', mode: 'LIVRAISON', quartier: 'Test', paiement: 'WAVE', totalVu: 10000 },
      });
      expect(r.statut).toBe(201);
      commande = r.corps;
    })).toBe(false);
    expect(await bouge(() => m.appeler(`/api/orders/${commande.reference}/capture`, { methode: 'POST', jeton: commande.jeton }))).toBe(true);
    expect(await stockDe(m.base, robe.taille('M'))).toBe(1);
    const { id } = await m.base.order.findFirstOrThrow({ where: { prenom: 'Test' } });
    expect(await bouge(async () => expect((await admin('POST', `/orders/${id}/statut`, { statut: 'ANNULEE' })).statut).toBe(200))).toBe(true);
    expect(await stockDe(m.base, robe.taille('M'))).toBe(2);
  });

  it('change seul au début et à la fin d’une promo montrée', async () => {
    const t = m.ctx.maintenant().getTime();
    await creerArticle(m.base, { nom: 'Robe Coumba', categorieId: robes, prix: 10000, prixPromo: 8000, promoDebut: new Date(t + 3_600_000), promoFin: new Date(t + 2 * 3_600_000) });
    const lire = () => m.appeler('/api/products');
    await lire();
    expect(await bouge(async () => m.horloge.avancer(1_800_000))).toBe(false);
    expect(await bouge(async () => m.horloge.avancer(1_801_000))).toBe(true);
    // La page relit, et connaît maintenant la date de fin.
    await lire();
    expect(await bouge(async () => m.horloge.avancer(3_600_000))).toBe(true);
    await lire();
    expect(await bouge(async () => m.horloge.avancer(3_600_000))).toBe(false);
  });

  it('l’affiche de l’accueil est la bonne dès la première page ouverte après l’enregistrement', async () => {
    await m.appeler('/');
    await expect.poll(async () => (await m.appeler<string>('/')).corps).toContain('affiche-avance');
    for (const affiche of ['/photos/p3.jpg', '/photos/p1.jpg', '/photos/p2.jpg']) {
      expect((await admin('PATCH', '/settings', { accueil: { videos: [{ id: '/videos/v2.mp4', affiche, lien: null }], phrases: [] } })).statut).toBe(200);
      expect((await m.appeler<string>('/')).corps).toContain(`affiche-avance"><img src="${affiche}"`);
    }
  });

  it('le plan du site ne reste dans aucun cache', async () => {
    expect((await m.appeler('/sitemap.xml')).entetes.get('cache-control')).toBe('no-cache');
  });
});
