import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AvisAdmin, CategorieAdmin, CommandeAdmin, ReglagesAdmin, SignatureEnvoi } from '@gnagnista/shared';
import { connecter, creerArticle, creerCategorie, creerMonde, type Monde, stockDe, VENDEUSE } from './outils/monde';

let m: Monde;
let admin: Awaited<ReturnType<typeof connecter>>;
beforeAll(async () => {
  m = await creerMonde({ env: { CLOUDINARY_CLOUD_NAME: 'gc', CLOUDINARY_API_KEY: 'cle', CLOUDINARY_API_SECRET: 'secret-cloudinary' } });
  admin = await connecter(m);
});
afterAll(() => m.fermer());

const ROUTES = `POST /logout|GET /moi|GET /products|POST /products|GET /products/x|PATCH /products/x|DELETE /products/x|POST /products/x/restaurer|POST /products/x/dupliquer
POST /variants/x/vendu|GET /ventes|DELETE /ventes/x|POST /promos|GET /categories|POST /categories|PATCH /categories/x|DELETE /categories/x|POST /categories/ordre|GET /orders|GET /orders/x|POST /orders/x/statut|POST /orders/x/effacer-cliente
GET /settings|PATCH /settings|GET /testimonials|POST /testimonials|PATCH /testimonials/x|DELETE /testimonials/x|POST /uploads/sign
GET /notifications|POST /notifications/read|GET /stats|GET /visitors|GET /visitors/x`.split(/[|\n]/).map((r) => r.split(' ') as [string, string]);

describe('accès', () => {
  it('chaque route admin existe, et répond 401 sans session', async () => {
    for (const [methode, chemin] of ROUTES) {
      const sans = await m.appeler(`/api/admin${chemin}`, { methode });
      expect([methode, chemin, sans.statut, sans.corps.erreur.code]).toEqual([methode, chemin, 401, 'NON_CONNECTEE']);
      if (chemin === '/logout') continue;
      const avec = await admin(methode, chemin);
      expect([methode, chemin, avec.corps?.erreur?.message]).not.toEqual([methode, chemin, 'Cette adresse n’existe pas.']);
    }
    expect((await m.appeler('/api/admin/nimporte')).statut).toBe(401);
  });
  it('refuse une écriture venue d’un autre site, même avec la session', async () => {
    const r = await m.appeler('/api/admin/categories', { methode: 'POST', corps: { nom: 'Piège' }, cookie: admin.cookie, entetes: { Origin: 'https://ailleurs.test' } });
    expect(r.corps.erreur.code).toBe('ORIGINE_REFUSEE');
  });
});

describe('catégories', () => {
  const creer = async (nom: string) => (await admin<CategorieAdmin>('POST', '/categories', { nom })).corps;
  const liste = async () => (await admin<{ categories: CategorieAdmin[] }>('GET', '/categories')).corps.categories;

  it('ne supprime jamais la dernière, même avec deux suppressions en même temps', async () => {
    const seule = await creer('Première');
    expect((await admin('DELETE', `/categories/${seule.id}`)).corps.erreur.code).toBe('DERNIERE_CATEGORIE');
    const autre = await creer('Deuxième');
    const r = await Promise.all([admin('DELETE', `/categories/${seule.id}`), admin('DELETE', `/categories/${autre.id}`)]);
    expect(r.map((x) => x.statut).sort()).toEqual([204, 409]);
    expect(await liste()).toHaveLength(1);
  });
  it('crée à la fin, refuse un nom déjà pris, et garde le slug en renommant', async () => {
    const c = await creer('Été');
    expect(c).toEqual({ id: expect.any(String), nom: 'Été', slug: 'ete', image: null, visible: true, guideTailles: null, nombre: 0 });
    expect((await liste()).at(-1)!.id).toBe(c.id);
    expect((await admin('POST', '/categories', { nom: ' ete ' })).corps.erreur.champs).toEqual({ nom: 'Cette catégorie existe déjà.' });
    const guide = [{ taille: 'M', poitrine: '89', hanches: '95' }];
    const r = await admin<CategorieAdmin>('PATCH', `/categories/${c.id}`, { nom: 'Plage', imageId: 'gnagnista/plage', guideTailles: guide });
    expect(r.corps).toMatchObject({ nom: 'Plage', slug: 'ete', image: 'https://res.cloudinary.com/gc/image/upload/f_auto,q_auto/gnagnista/plage', guideTailles: guide });
    expect((await admin<CategorieAdmin>('PATCH', `/categories/${c.id}`, { guideTailles: null })).corps).toMatchObject({ guideTailles: null, image: r.corps.image });
    expect((await creer('Ete')).slug).toBe('ete-2');
  });
  it('change l’ordre, les absentes à la fin', async () => {
    const avant = (await liste()).map((c) => c.id);
    const derniere = avant.at(-1)!;
    expect((await admin('POST', '/categories/ordre', { ids: [derniere, 'inconnue'] })).statut).toBe(204);
    expect((await liste()).map((c) => c.id)).toEqual([derniere, ...avant.slice(0, -1)]);
  });
  it('supprimer déplace tous les articles, corbeille comprise, ou ne change rien si une étape échoue', async () => {
    const [de, vers] = [await creer('Départ'), await creer('Arrivée')];
    await creerArticle(m.base, { nom: 'A déplacer', categorieId: de.id, prix: 1000 });
    await creerArticle(m.base, { nom: 'B déplacer', categorieId: de.id, prix: 1000, statut: 'ARCHIVE', archiveLe: new Date() });
    const compter = (id: string) => m.base.product.count({ where: { categorieId: id } });
    const pleine = await admin('DELETE', `/categories/${de.id}`);
    expect([pleine.statut, pleine.corps.erreur.code, pleine.corps.nombre]).toEqual([409, 'CATEGORIE_PLEINE', 2]);
    expect((await admin('DELETE', `/categories/${de.id}?vers=${de.id}`)).statut).toBe(400);

    // Une panne juste après le déplacement, au moment d'effacer la catégorie.
    await m.base.$executeRawUnsafe(`CREATE FUNCTION panne() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'panne de test'; END $$ LANGUAGE plpgsql`);
    await m.base.$executeRawUnsafe('CREATE TRIGGER panne BEFORE DELETE ON "categories" FOR EACH ROW EXECUTE FUNCTION panne()');
    expect((await admin('DELETE', `/categories/${de.id}?vers=${vers.id}`)).statut).toBe(500);
    expect([await compter(de.id), await compter(vers.id)]).toEqual([2, 0]);
    await m.base.$executeRawUnsafe('DROP TRIGGER panne ON "categories"');

    expect((await admin('DELETE', `/categories/${de.id}?vers=${vers.id}`)).statut).toBe(204);
    expect([await compter(vers.id), await m.base.category.count({ where: { id: de.id } })]).toEqual([2, 0]);
    expect((await liste()).find((c) => c.id === vers.id)!.nombre).toBe(1);
  });
});

describe('commandes', () => {
  it('cherche, confirme, annule, et rend le stock', async () => {
    const { id } = await creerCategorie(m.base, 'Jupes');
    const jupe = await creerArticle(m.base, { nom: 'Jupe Test', categorieId: id, prix: 5000, stocks: { M: 4 } });
    const passer = (prenom: string, paiement: string | null) => m.appeler('/api/orders', {
      methode: 'POST', corps: { mode: 'LIVRAISON', prenom, telephone: '77 123 45 67', quartier: 'Test', paiement, totalVu: 10000, lignes: [{ varianteId: jupe.taille('M'), quantite: 2 }] },
    });
    const a = await passer('Zoé', null);
    await passer('Autre', 'WAVE');
    const lister = async (q = '') => (await admin<{ commandes: CommandeAdmin[] }>('GET', `/orders${q}`)).corps.commandes;
    expect((await lister()).map((c) => c.prenom)).toEqual(['Zoé']);
    expect((await lister('?statut=PAIEMENT_ATTENDU')).map((c) => c.prenom)).toEqual(['Autre']);
    expect(await lister('?q=zoe')).toHaveLength(1);
    expect(await lister(`?q=${a.corps.reference.toLowerCase()}`)).toHaveLength(1);
    expect(await lister('?q=personne')).toEqual([]);

    const [c] = await lister();
    expect(c).toEqual({
      id: expect.any(String), reference: a.corps.reference, prenom: 'Zoé', mode: 'LIVRAISON', telephone: '+221771234567', quartier: 'Test', paiement: null, statut: 'NOUVELLE', envoiConfirme: false, total: 10000, creeLe: expect.any(String),
      lignes: [{ id: expect.any(String), varianteId: jupe.taille('M'), nom: 'Jupe Test', taille: 'M', couleur: '', promo: false, prixUnitaire: 5000, quantite: 2, photo: expect.stringContaining('jupe-test') }],
    });
    const statut = (s: string) => admin('POST', `/orders/${c!.id}/statut`, { statut: s });
    expect((await statut('CONFIRMEE')).corps.statut).toBe('CONFIRMEE');
    expect(await stockDe(m.base, jupe.taille('M'))).toBe(2);
    expect([(await statut('NOUVELLE')).corps.erreur.code, (await statut('INVENTE')).statut]).toEqual(['PASSAGE_REFUSE', 400]);
    await statut('ANNULEE');
    expect(await stockDe(m.base, jupe.taille('M'))).toBe(4);
    expect((await admin('GET', '/orders/inconnue')).statut).toBe(404);
  });
});

describe('réglages', () => {
  it('redemande le mot de passe pour un numéro ou un lien de paiement, avec 5 essais au plus', async () => {
    const lienWave = 'https://pay.wave.com/m/test';
    const sans = await admin('PATCH', '/settings', { lienWave });
    expect([sans.statut, sans.corps.erreur.champs]).toEqual([400, { motDePasse: 'Écrivez votre mot de passe pour changer ce réglage.' }]);
    for (let i = 0; i < 5; i++) expect((await admin('PATCH', '/settings', { lienWave, motDePasse: 'faux' })).corps.erreur.champs).toEqual({ motDePasse: 'Mot de passe incorrect.' });
    expect((await admin('PATCH', '/settings', { lienWave, motDePasse: VENDEUSE.motDePasse })).statut).toBe(429);
    m.horloge.avancer(16 * 60_000);
    for (const faux of ['https://pay.wave.com.pirate.test/m/x', 'http://pay.wave.com/m/x']) {
      expect((await admin('PATCH', '/settings', { lienWave: faux, motDePasse: VENDEUSE.motDePasse })).corps.erreur.champs).toHaveProperty('lienWave');
    }
    const ok = await admin<ReglagesAdmin>('PATCH', '/settings', { lienWave, numeroPaiement: '221770000000', motDePasse: VENDEUSE.motDePasse });
    expect(ok.corps).toMatchObject({ lienWave, numeroPaiement: '221770000000', orangeActif: false });
    expect(JSON.stringify(ok.corps)).not.toContain('motDePasse');
  });
  it('change les textes et le seuil sans mot de passe, et les montre aussitôt dans la boutique', async () => {
    const { corps: r } = await admin<ReglagesAdmin>('GET', '/settings');
    const apropos = { ...r.apropos, nom: 'Gnagna Diouf', ville: 'Thiaroye', retrait: 'Oui', photo: 'gnagnista/moi' };
    const ok = await admin<ReglagesAdmin>('PATCH', '/settings', { apropos, seuilStock: 3 });
    expect([ok.statut, ok.corps.seuilStock, ok.corps.lienWave]).toEqual([200, 3, 'https://pay.wave.com/m/test']);
    const publics = (await m.appeler('/api/settings')).corps;
    expect(publics).toMatchObject({ retrait: { ville: 'Thiaroye' }, apropos: { photo: ok.corps.apropos.photo } });
    // Renvoyer l'adresse affichée ne l'abîme pas.
    await admin('PATCH', '/settings', { apropos: ok.corps.apropos });
    expect((await m.appeler('/api/settings')).corps).toEqual(publics);
  });
});

describe('avis', () => {
  it('publie seulement avec un texte et l’accord de la cliente', async () => {
    const { statut, corps: a } = await admin<AvisAdmin>('POST', '/testimonials', { nom: 'Test', message: '' });
    expect([statut, a]).toEqual([201, { id: expect.any(String), nom: 'Test', message: '', commandeId: null, accord: false, publie: false }]);
    for (const essai of [{ publie: true }, { publie: true, accord: true }, { publie: true, message: 'Texte' }]) {
      expect((await admin('PATCH', `/testimonials/${a.id}`, essai)).corps.erreur.champs).toHaveProperty('publie');
    }
    expect((await admin('PATCH', `/testimonials/${a.id}`, { publie: true, accord: true, message: 'Texte' })).corps.publie).toBe(true);
    expect((await admin('PATCH', `/testimonials/${a.id}`, { accord: false })).statut).toBe(400);
    expect((await m.appeler('/api/testimonials')).corps.avis).toHaveLength(1);
    expect((await admin('POST', '/testimonials', { nom: 'Test', message: '', commandeId: 'inconnue' })).statut).toBe(400);
    expect((await admin('DELETE', `/testimonials/${a.id}`)).statut).toBe(204);
    expect((await admin('GET', '/testimonials')).corps.avis).toEqual([]);
  });

  it('garde 300 caractères et des emojis, sans rien changer', async () => {
    const message = `${'Texte d’essai 😍 assez long 👗✨. '.repeat(12).slice(0, 292)} fin 💃🏾`;
    expect(message.length).toBeGreaterThanOrEqual(298);
    const { corps: a } = await admin<AvisAdmin>('POST', '/testimonials', { nom: 'Test 🌸', message, accord: true, publie: true });
    expect((await m.appeler('/api/testimonials')).corps.avis).toEqual([{ id: a.id, nom: 'Test 🌸', message }]);
    expect((await admin('DELETE', `/testimonials/${a.id}`)).statut).toBe(204);
  });
});

describe('envoi de photos', () => {
  it('signe pour 10 minutes, sans donner le secret', async () => {
    const { statut, corps: s } = await admin<SignatureEnvoi>('POST', '/uploads/sign');
    expect([statut, s.cloudName, s.apiKey, s.dossier]).toEqual([200, 'gc', 'cle', 'gnagnista']);
    expect(s.signature).toBe(createHash('sha1').update(`folder=gnagnista&timestamp=${s.timestamp}secret-cloudinary`).digest('hex'));
    expect(JSON.stringify(s)).not.toContain('secret-cloudinary');
    // Cloudinary refuse une signature datée de plus d'une heure : il doit en rester 10 minutes.
    const reste = s.timestamp + 3600 - m.ctx.maintenant().getTime() / 1000;
    expect(reste).toBeGreaterThan(590);
    expect(reste).toBeLessThanOrEqual(600);
  });
  it('dit clairement si Cloudinary n’est pas réglé', async () => {
    const sans = await creerMonde();
    try {
      const r = await (await connecter(sans))('POST', '/uploads/sign');
      expect([r.statut, r.corps.erreur.code]).toEqual([503, 'ENVOI_INDISPONIBLE']);
    } finally {
      await sans.fermer();
    }
  });
});
