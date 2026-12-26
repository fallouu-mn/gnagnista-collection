import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Alerte, type EnvoiVideo, MESSAGE_QUOTA, type VideoAdmin, type VideosBoutique } from '@gnagnista/shared';
import { signer } from '../src/services/cloudinary';
import { surveillerQuota } from '../src/services/quota';
import { lancerTaches } from '../src/services/taches';
import { connecter, creerArticle, creerCategorie, creerMonde, type Monde, SITE } from './outils/monde';

const HEURE = 3_600_000;
const JOUR = 24 * HEURE;
/** Une vidéo de téléphone : 20 secondes, 40 Mo. */
const DE_TELEPHONE = { duration: 20, bytes: 40_000_000, width: 1080, height: 1920, format: 'mov', codec: 'hevc', pix_format: 'yuv420p10le', audio_codec: 'aac' };
/** Comme « Download (1).mp4 », mesurée le 26 décembre 2026. */
const DE_TIKTOK = { duration: 20.2, bytes: 1_392_044, width: 576, height: 1024, format: 'mp4', codec: 'h264', pix_format: 'yuv420p', audio_codec: 'aac' };

// Le faux Cloudinary
let fiche: object | null = DE_TELEPHONE;
let poidsPrepare: (reglage: string) => number | null = () => 2_800_000;
let usage: () => Response = () => Response.json({ credits: { used_percent: 12 } });
let efface = true;
/** Ce que répond l'adresse de la vignette, dans l'ordre. Ensuite, 200. */
let vignettes: number[] = [];
const appels: { chemin: string; corps: URLSearchParams }[] = [];
const reseau = (async (url: string, init: RequestInit) => {
  if (url.startsWith('https://res.cloudinary.com/')) return new Response('', { status: vignettes.shift() ?? 200 });
  const chemin = url.replace('https://api.cloudinary.com/v1_1/gc/', '');
  if (chemin === 'usage') return usage();
  const corps = init.body as URLSearchParams;
  appels.push({ chemin, corps });
  if (chemin.endsWith('/destroy')) return Response.json({ result: efface ? 'ok' : 'erreur' });
  if (!fiche) return Response.json({ error: { message: 'Resource not found' } }, { status: 404 });
  // Sans ce champ, le vrai Cloudinary ne dit ni la durée ni le codec.
  if (corps.get('media_metadata') !== 'true') return Response.json({});
  const eager = corps.get('eager');
  if (!eager) return Response.json(fiche);
  const bytes = poidsPrepare(eager);
  return bytes === null ? Response.json({}, { status: 500 }) : Response.json({ ...fiche, eager: [{ bytes }] });
}) as unknown as typeof fetch;

let m: Monde;
let admin: Awaited<ReturnType<typeof connecter>>;
let robes: string;
const dossier = mkdtempSync(join(tmpdir(), 'gc-videos-'));

beforeAll(async () => {
  writeFileSync(join(dossier, 'index.html'), '<html><head><title>Accueil</title><meta name="description" content="x" /></head><body></body></html>');
  m = await creerMonde({ dossierSite: dossier, reseau, env: { CLOUDINARY_CLOUD_NAME: 'gc', CLOUDINARY_API_KEY: 'cle', CLOUDINARY_API_SECRET: 'secret' } });
  admin = await connecter(m);
  robes = (await creerCategorie(m.base, 'Robes')).id;
});
afterAll(async () => { await m.fermer(); rmSync(dossier, { recursive: true, force: true }); });
beforeEach(async () => {
  await m.base.video.deleteMany();
  appels.length = 0;
  fiche = DE_TELEPHONE; poidsPrepare = () => 2_800_000; efface = true; vignettes = []; m.ctx.quota.part = null;
});

const envoyer = async () => (await admin<EnvoiVideo>('POST', '/videos/envoi', {})).corps.id;
const recue = (id: string) => admin<VideoAdmin & { erreur?: { code: string; message: string } }>('POST', `/videos/${id}/recue`);
const enListe = async (id: string) => (await admin<{ videos: VideoAdmin[] }>('GET', '/videos')).corps.videos.find((v) => v.id === id);
const boutique = async () => (await m.appeler<VideosBoutique>('/api/videos')).corps;
async function prete(plus: object = {}): Promise<string> {
  const id = await envoyer();
  expect((await recue(id)).statut).toBe(200);
  await vi.waitFor(async () => { expect((await enListe(id))?.prete).toBe(true); });
  if (Object.keys(plus).length) expect((await admin('PATCH', `/videos/${id}`, plus)).statut).toBe(200);
  return id;
}

describe('envoi', () => {
  it('signe un envoi direct vers Cloudinary, sans donner le secret, et sans permettre de remplacer un fichier', async () => {
    const { statut, corps } = await admin<EnvoiVideo>('POST', '/videos/envoi', {});
    expect(statut).toBe(201);
    expect(corps).toEqual({ id: expect.any(String), cloudName: 'gc', apiKey: 'cle', timestamp: expect.any(Number), publicId: expect.stringMatching(/^gnagnista\/videos\/[0-9a-f-]{36}$/), signature: signer({ overwrite: 'false', public_id: corps.publicId, timestamp: corps.timestamp }, 'secret') });
    // Reprendre un envoi garde le même fichier. Une vidéo pas arrivée ne se voit nulle part.
    expect((await admin<EnvoiVideo>('POST', '/videos/envoi', { id: corps.id })).corps.publicId).toBe(corps.publicId);
    expect(await enListe(corps.id)).toBeUndefined();
    expect((await m.appeler('/api/admin/videos/envoi', { methode: 'POST', corps: {} })).statut).toBe(401);
  });

  it('refuse une vidéo de 49 secondes, l’efface de Cloudinary et n’en garde rien', async () => {
    fiche = { ...DE_TIKTOK, duration: 49.07 };
    const id = await envoyer();
    const r = await recue(id);
    expect([r.statut, r.corps.erreur]).toEqual([400, expect.objectContaining({
      code: 'VIDEO_REFUSEE', message: 'Votre vidéo dure 49 secondes. Le maximum est 30. Coupez-la en deux dans votre galerie, puis ajoutez les deux parties.',
    })]);
    expect(appels.at(-1)!.chemin).toBe('video/destroy');
    expect(await m.base.video.count({ where: { id } })).toBe(0);
  });

  it('accepte 31 secondes, refuse un fichier trop lourd ou sans image', async () => {
    fiche = { ...DE_TELEPHONE, duration: 31 };
    expect((await recue(await envoyer())).statut).toBe(200);
    for (const refusee of [{ ...DE_TELEPHONE, bytes: 105_000_000 }, { ...DE_TELEPHONE, width: undefined, height: undefined }]) {
      fiche = refusee;
      expect((await recue(await envoyer())).corps.erreur?.code).toBe('VIDEO_REFUSEE');
    }
  });

  it('une vidéo refusée que Cloudinary n’efface pas est reprise à l’heure suivante', async () => {
    fiche = { ...DE_TELEPHONE, duration: 60 }; efface = false;
    const id = await envoyer();
    expect((await recue(id)).statut).toBe(400);
    expect([await enListe(id), (await admin('POST', `/videos/${id}/restaurer`)).statut]).toEqual([undefined, 404]);
    efface = true;
    await lancerTaches(m.ctx);
    expect(await m.base.video.count({ where: { id } })).toBe(0);
  });

  it('dit que la vidéo n’est pas arrivée si Cloudinary ne la connaît pas, et laisse réessayer', async () => {
    fiche = null;
    const id = await envoyer();
    const r = await recue(id);
    expect([r.statut, r.corps.erreur?.code]).toEqual([409, 'VIDEO_ABSENTE']);
    fiche = DE_TELEPHONE;
    expect((await recue(id)).statut).toBe(200);
  });
});

describe('version montrée', () => {
  it('prépare une version légère, au débit limité, jamais agrandie', async () => {
    const id = await prete({ publiee: true });
    const reglage = 'c_limit,w_720,h_1280/q_80,br_1400k,fps_1-30,vc_h264,ac_aac/f_mp4';
    expect(appels.filter((a) => a.corps.has('eager')).map((a) => a.corps.get('eager'))).toEqual([reglage]);
    const [v] = (await boutique()).videos;
    expect(v!.url).toMatch(new RegExp(`^https://res\\.cloudinary\\.com/gc/video/upload/${reglage}/v\\d+/gnagnista/videos/[0-9a-f-]+\\.mp4$`));
    expect(v!.affiche).toContain('/video/upload/so_auto,c_limit,w_480,h_854,q_auto,f_auto/');
    expect(v).toMatchObject({ id, sonore: true, largeur: 1080, hauteur: 1920 });
  });

  it('sert telle quelle une vidéo déjà légère : elle ne devient ni plus grande ni plus lourde', async () => {
    fiche = DE_TIKTOK;
    const id = await prete({ publiee: true });
    expect(appels.some((a) => a.corps.has('eager'))).toBe(false);
    expect((await boutique()).videos[0]!.url).toMatch(/\/video\/upload\/fl_original\/v\d+\/gnagnista\/videos\/[0-9a-f-]+\.mp4$/);
    expect(await m.base.video.findUnique({ where: { id } })).toMatchObject({ reglage: expect.stringMatching(/^fl_original\/v\d+$/), poids: 1_392_044, poidsMontre: 1_392_044 });
  });

  it('baisse le débit tant que la version dépasse 6 Mo pour 30 secondes', async () => {
    fiche = { ...DE_TELEPHONE, duration: 30 };
    poidsPrepare = (r) => (r.includes('br_1400k') ? 6_100_000 : 5_200_000);
    const id = await prete();
    expect(await m.base.video.findUnique({ where: { id } })).toMatchObject({ reglage: expect.stringContaining('br_1190k'), poidsMontre: 5_200_000 });
  });

  it('une petite vidéo que tous les téléphones ne lisent pas est refaite sans dépasser son poids', async () => {
    fiche = { ...DE_TIKTOK, codec: 'hevc' };
    poidsPrepare = (r) => (r.includes('br_423k') ? 1_450_000 : 1_000_000);
    const id = await prete();
    expect(await m.base.video.findUnique({ where: { id } })).toMatchObject({ reglage: expect.stringContaining('br_360k'), poidsMontre: 1_000_000 });
  });

  it('un réglage changé plus tard refait les vidéos déjà en ligne, sans les cacher et sans nouvel envoi', async () => {
    const id = await prete({ publiee: true });
    const { reglage } = (await m.base.video.findUnique({ where: { id } }))!;
    const ancien = 'c_limit,w_720,h_1280/br_1200k,fps_1-30,vc_h264,ac_aac/f_mp4/v1';
    await m.base.video.update({ where: { id }, data: { reglage: ancien, poidsMontre: 2_000_000 } });
    const adresse = async () => (await boutique()).videos.map((v) => v.url).join();
    appels.length = 0;

    // Au-dessus de 70 % du quota, on attend.
    usage = () => Response.json({ credits: { used_percent: 75 } });
    await lancerTaches(m.ctx);
    expect(appels).toEqual([]);
    usage = () => Response.json({ credits: { used_percent: 12 } });
    // Ratée : l'ancienne version reste en ligne.
    poidsPrepare = () => null;
    await lancerTaches(m.ctx);
    expect(await adresse()).toContain(ancien);
    poidsPrepare = () => 2_800_000;
    const numero = m.ctx.version.lire();
    await lancerTaches(m.ctx);
    expect(await adresse()).toContain(reglage);
    expect([(await m.base.video.findUnique({ where: { id } }))!.poidsMontre, m.ctx.version.lire() > numero]).toEqual([2_800_000, true]);

    // À jour : plus rien n'est redemandé.
    appels.length = 0;
    await lancerTaches(m.ctx);
    expect(appels).toEqual([]);
    await m.base.siteAlert.deleteMany();
  });

  it('attend l’image de la vignette avant de montrer la vidéo', async () => {
    vignettes = [423, 500];
    const id = await envoyer();
    await recue(id);
    await admin('PATCH', `/videos/${id}`, { publiee: true });
    await vi.waitFor(() => { expect(vignettes).toEqual([]); }, { timeout: 6_000 });
    expect([(await enListe(id))!.prete, (await boutique()).videos]).toEqual([false, []]);
    m.horloge.avancer(HEURE);
    await lancerTaches(m.ctx);
    expect((await boutique()).videos.map((v) => v.id)).toEqual([id]);
  }, 15_000);

  it('reprend à l’heure suivante une préparation ratée, et ne montre rien avant', async () => {
    poidsPrepare = () => null;
    const id = await envoyer();
    await recue(id);
    expect((await admin('PATCH', `/videos/${id}`, { publiee: true })).statut).toBe(200);
    await vi.waitFor(() => { expect(appels.some((a) => a.corps.has('eager'))).toBe(true); });
    expect([(await enListe(id))!.prete, (await boutique()).videos]).toEqual([false, []]);
    poidsPrepare = () => 2_000_000;
    m.horloge.avancer(HEURE);
    await lancerTaches(m.ctx);
    expect((await boutique()).videos.map((v) => v.id)).toEqual([id]);
  });
});

describe('boutique', () => {
  it('donne les vidéos de la plus récente à la plus ancienne, avec le prix du moment de chaque article', async () => {
    const [enPromo, normal, brouillon] = await Promise.all([
      creerArticle(m.base, { nom: 'Robe en promo', categorieId: robes, prix: 10000, prixPromo: 8000, promoFin: new Date(m.ctx.maintenant().getTime() + JOUR) }),
      creerArticle(m.base, { nom: 'Robe normale', categorieId: robes, prix: 15000 }),
      creerArticle(m.base, { nom: 'Robe cachée', categorieId: robes, prix: 15000, statut: 'BROUILLON' }),
    ]);
    const ancienne = await prete({ publiee: true });
    m.horloge.avancer(1000);
    const recente = await prete({ titre: ' Deux robes ', articles: [normal.id, enPromo.id, brouillon.id], publiee: true });
    await prete();

    const lu = await m.appeler<VideosBoutique>('/api/videos');
    expect(lu.corps.videos.map((v) => v.id)).toEqual([recente, ancienne]);
    expect(lu.corps.videos[0]).toMatchObject({ titre: 'Deux robes', articles: [{ nom: 'Robe normale', prixActif: 15000 }, { nom: 'Robe en promo', prix: 10000, prixActif: 8000, pourcentage: 20 }] });
    expect(Object.keys(lu.corps.videos[0]!).sort()).toEqual(['affiche', 'articles', 'hauteur', 'id', 'largeur', 'sonore', 'titre', 'url']);

    // La promo finit : le numéro change seul, et le prix normal revient.
    const numero = lu.entetes.get('x-version');
    m.horloge.avancer(2 * JOUR);
    const apres = await m.appeler<VideosBoutique>('/api/videos');
    expect(apres.entetes.get('x-version')).not.toBe(numero);
    expect(apres.corps.videos[0]!.articles[1]).toMatchObject({ prixActif: 10000, pourcentage: 0 });
  });

  it('masquée puis remise, une vidéo garde sa place. Supprimée, elle revient avec « Annuler »', async () => {
    const [a, b] = [await prete({ publiee: true }), await prete({ publiee: true })];
    const ordre = async () => (await boutique()).videos.map((v) => v.id);
    await admin('PATCH', `/videos/${a}`, { publiee: false });
    expect(await ordre()).toEqual([b]);
    await admin('PATCH', `/videos/${a}`, { publiee: true });
    expect(await ordre()).toEqual([b, a]);
    expect((await admin('DELETE', `/videos/${b}`)).statut).toBe(204);
    expect(await ordre()).toEqual([a]);
    expect((await admin('PATCH', `/videos/${b}`, { titre: 'x' })).statut).toBe(404);
    expect((await admin('POST', `/videos/${b}/restaurer`)).statut).toBe(200);
    expect(await ordre()).toEqual([b, a]);
  });

  it('refuse plus de trois articles, un article en double ou inconnu, et la 21e vidéo en ligne', async () => {
    const id = await prete();
    for (const articles of [['a', 'b', 'c', 'd'], ['a', 'a'], ['inconnu']]) expect((await admin('PATCH', `/videos/${id}`, { articles })).statut).toBe(400);
    await m.base.video.createMany({ data: Array.from({ length: 20 }, (_, i) => ({ cloudinaryId: `gnagnista/videos/${i}`, publiee: true, recueLe: new Date(), preteLe: new Date() })) });
    const r = await admin('PATCH', `/videos/${id}`, { publiee: true });
    expect([r.statut, r.corps.erreur.code]).toEqual([409, 'TROP_DE_VIDEOS']);
  });

  it('compte les vues par jour, sans la vendeuse ni les robots, et sans rien garder de la cliente', async () => {
    const id = await prete({ publiee: true });
    const vue = (plus = {}) => m.appeler(`/api/videos/${id}/vue`, { methode: 'POST', ...plus });
    expect([(await vue()).statut, (await vue()).statut]).toEqual([204, 204]);
    await vue({ cookie: admin.cookie });
    await vue({ entetes: { 'User-Agent': 'Googlebot/2.1' } });
    expect((await m.appeler('/api/videos/inconnue/vue', { methode: 'POST' })).statut).toBe(204);
    expect(await m.base.videoView.findMany()).toEqual([{ videoId: id, jour: expect.any(Date), vues: 2 }]);
    expect((await enListe(id))!.vues).toBe(2);
  });

  it('efface de Cloudinary, après un jour, une vidéo supprimée et un envoi abandonné', async () => {
    const [supprimee, abandonnee, gardee] = [await prete(), await envoyer(), await prete()];
    await admin('DELETE', `/videos/${supprimee}`);
    m.horloge.avancer(23 * HEURE);
    await lancerTaches(m.ctx);
    expect(await m.base.video.count()).toBe(3);
    appels.length = 0;
    m.horloge.avancer(2 * HEURE);
    await lancerTaches(m.ctx);
    expect(appels.map((a) => a.chemin)).toEqual(['video/destroy', 'video/destroy']);
    expect((await m.base.video.findMany()).map((v) => v.id)).toEqual([gardee]);
    expect(abandonnee).toBeTruthy();
  });
});

describe('partage', () => {
  it('montre l’image, le titre et le prix du moment, et 404 si la vidéo n’est plus là', async () => {
    const robe = await creerArticle(m.base, { nom: 'Robe <à> partager', categorieId: robes, prix: 12000 });
    const id = await prete({ articles: [robe.id], publiee: true });
    const { statut, corps, entetes } = await m.appeler<string>(`/video/${id}`);
    expect([statut, entetes.get('cache-control')]).toEqual([200, 'no-cache']);
    expect(corps).toContain('<title>Robe &lt;à&gt; partager | Gnagnista Collection</title>');
    expect(corps).toMatch(/og:description" content="[^"]*12.000/);
    expect(corps).toMatch(/og:image" content="https:\/\/res\.cloudinary\.com\/gc\/video\/upload\/so_auto,c_limit,w_800,q_auto,f_jpg\/gnagnista\/videos\/[^"]+\.jpg"/);
    expect(corps).toContain(`<link rel="canonical" href="${SITE}/video/${id}" />`);
    await admin('PATCH', `/videos/${id}`, { publiee: false });
    expect((await m.appeler(`/video/${id}`)).statut).toBe(404);
  });
});

describe('quota', () => {
  const alertes = async () => (await admin<{ alertes: Alerte[] }>('GET', '/notifications')).corps.alertes.filter((a) => a.type === 'VIDEOS_TRES_VUES');

  it('prévient Gnagna à 70 %, une seule fois par mois, sans arrêter les vidéos', async () => {
    usage = () => Response.json({ credits: { used_percent: 71.4 } });
    await surveillerQuota(m.ctx);
    await surveillerQuota(m.ctx);
    const [alerte, ...reste] = await alertes();
    expect([alerte, reste]).toEqual([expect.objectContaining({ message: MESSAGE_QUOTA, lue: false, commandeId: null, produitId: null }), []]);
    expect((await boutique()).economie).toBe(false);
    await admin('POST', '/notifications/read', { ids: [alerte!.id] });
    expect((await alertes())[0]!.lue).toBe(true);
    await m.base.siteAlert.updateMany({ data: { lue: false } });
    expect((await admin('POST', '/notifications/read', { toutes: true })).statut).toBe(204);
    expect((await alertes())[0]!.lue).toBe(true);
    m.horloge.avancer(32 * JOUR);
    await surveillerQuota(m.ctx);
    expect(await m.base.siteAlert.count()).toBe(2);
  });

  it('arrête les vidéos à 90 %, les remet ensuite, et prévient les pages ouvertes', async () => {
    const numero = m.ctx.version.lire();
    usage = () => Response.json({ bandwidth: { used_percent: 93 }, storage: { used_percent: 2 } });
    await surveillerQuota(m.ctx);
    expect([(await boutique()).economie, m.ctx.version.lire() > numero]).toEqual([true, true]);
    usage = () => Response.json({ credits: { used_percent: 20 } });
    await surveillerQuota(m.ctx);
    expect((await boutique()).economie).toBe(false);
  });

  it('continue si le quota est illisible, et le note sans rien dire de secret', async () => {
    m.journal.length = 0;
    for (const reponse of [() => Response.json({}), () => new Response('', { status: 401 }), () => { throw new TypeError('échec https://api.cloudinary.com/v1_1/gc/usage'); }]) {
      usage = reponse;
      m.ctx.quota.part = 95;
      await surveillerQuota(m.ctx);
      expect((await boutique()).economie).toBe(false);
    }
    const notes = m.journal.filter((l) => l.includes('quota Cloudinary illisible'));
    expect(notes).toHaveLength(3);
    expect(notes.join()).not.toMatch(/api\.cloudinary|secret/);
  });
});
