import { createHash } from 'node:crypto';
import { setTimeout as attendre } from 'node:timers/promises';
import {
  type EnvoiVideo, type ModifVideo, QUOTA_ALERTE, QUOTA_ECONOMIE, refusDuree, refusPoids, type VideoAdmin, type VideoBoutique, type VideosBoutique, VIDEOS_EN_LIGNE_MAX,
} from '@gnagnista/shared';
import type { Tx } from '../base';
import type { Contexte } from '../contexte';
import { debutDuJour, HEURE, ilYA, JOUR } from '../dates';
import { champInvalide, ErreurApi, introuvable } from '../erreurs';
import type { Prisma } from '../generated/prisma/client';
import { resumeErreur } from '../journal';
import { adresseMedia } from '../medias';
import { cartesDe } from './catalogue';
import { DOSSIER, demanderCloudinary, effacerMedia, signer } from './cloudinary';

/** « Annuler » n'est proposé que quelques secondes. Un jour laisse le temps de la remettre à la main, en cas d'erreur. */
const GARDE = JOUR;
/** 720p, 30 images par seconde, H.264 : lu par tous les téléphones, et par les navigateurs de TikTok et Snapchat. */
const FORME = 'c_limit,w_720,h_1280';
/** La finesse du tissu. Sans ce mot, Cloudinary lisse la dentelle et n'utilise pas la place permise : comparé à l'œil le 26 décembre 2026. */
const FINESSE = 'q_80';
/** Le plafond, en kbit/s. Avec le son, 30 secondes restent sous 6 Mo. */
const DEBIT = 1400;
/** Encore trop lourde : on baisse peu à peu, pour garder la plus belle image qui passe. */
const PARTS = [1, 0.85, 0.6, 0.35];
const DEBIT_MIN = 300;
const SON = 128;
/** Ce que la version montrée ne dépasse jamais, par seconde de vidéo : 6 Mo pour 30 secondes. */
const OCTETS_PAR_SECONDE = 6_000_000 / 30;
/**
 * Le numéro de ces réglages, à la fin de `reglage`. Changer un des nombres ci-dessus suffit : il change aussi,
 * et la tâche de l'heure refait les vidéos déjà en ligne depuis le fichier envoyé (`refaireAnciennes`).
 */
const NUMERO = `v${parseInt(createHash('sha1').update(JSON.stringify([FORME, FINESSE, DEBIT, PARTS, OCTETS_PAR_SECONDE])).digest('hex').slice(0, 7), 16)}`;
/** Un essai raté peut venir du réseau. Ensuite, la tâche de l'heure reprend. */
const ESSAIS = [0, 10_000, 60_000];
/** Le fichier envoyé, sans y toucher. Sans ce mot, Cloudinary refait la vidéo de lui-même : 2,8 Mo livrés pour 1,4 Mo envoyés, mesuré le 26 décembre 2026. */
const ORIGINAL = 'fl_original';
/** Une image de la vidéo, choisie par Cloudinary parmi les premières secondes : jamais un écran noir de début. */
const AFFICHE = 'so_auto,c_limit,w_480,h_854,q_auto,f_auto';

const EN_LIGNE = { publiee: true, supprimeeLe: null, preteLe: { not: null } } satisfies Prisma.VideoWhereInput;
const AVEC_ARTICLES = { articles: { orderBy: { ordre: 'asc' } } } satisfies Prisma.VideoInclude;
type VideoLue = Prisma.VideoGetPayload<{ include: typeof AVEC_ARTICLES }>;

export const afficheVideo = ({ config }: Pick<Contexte, 'config'>, cloudinaryId: string, reglage = AFFICHE) => `${adresseMedia(config, cloudinaryId, 'video', reglage)}.jpg`;
/** Le numéro dans l'adresse : le navigateur garde le fichier 30 jours sans le redemander, et prend le nouveau si le réglage change. */
const adresseVideo = ({ config }: Pick<Contexte, 'config'>, v: Pick<VideoLue, 'cloudinaryId' | 'reglage'>) => `${adresseMedia(config, v.cloudinaryId, 'video', v.reglage || NUMERO)}.mp4`;

// La boutique

export async function lireVideos(ctx: Contexte): Promise<VideosBoutique> {
  const videos = await ctx.base.video.findMany({ where: EN_LIGNE, include: AVEC_ARTICLES, orderBy: [{ publieeLe: 'desc' }, { id: 'asc' }], take: VIDEOS_EN_LIGNE_MAX });
  const cartes = await cartesDe(ctx, videos.flatMap((v) => v.articles.map((a) => a.produitId)));
  return {
    videos: videos.map((v): VideoBoutique => ({
      id: v.id, titre: v.titre, affiche: afficheVideo(ctx, v.cloudinaryId), url: adresseVideo(ctx, v), largeur: v.largeur, hauteur: v.hauteur, sonore: v.sonore,
      articles: v.articles.flatMap((a) => cartes.get(a.produitId) ?? []),
    })),
    economie: enEconomie(ctx),
  };
}

export const enEconomie = ({ quota }: Pick<Contexte, 'quota'>): boolean => (quota.part ?? 0) >= QUOTA_ECONOMIE;

/** Un nombre par vidéo et par jour, rien de plus. Une vidéo masquée entre-temps ne compte pas. */
export async function noterVue({ base, maintenant }: Contexte, id: string): Promise<void> {
  if (!(await base.video.count({ where: { id, ...EN_LIGNE } }))) return;
  const cle = { videoId: id, jour: debutDuJour(maintenant()) };
  await base.videoView.upsert({ where: { videoId_jour: cle }, create: { ...cle, vues: 1 }, update: { vues: { increment: 1 } } });
}

// L'espace vendeuse

async function versAdmin(ctx: Contexte, videos: VideoLue[]): Promise<VideoAdmin[]> {
  const depuis = ilYA(debutDuJour(ctx.maintenant()), 29 * JOUR);
  const vues = await ctx.base.videoView.groupBy({ by: ['videoId'], where: { videoId: { in: videos.map((v) => v.id) }, jour: { gte: depuis } }, _sum: { vues: true } });
  return videos.map((v) => ({
    id: v.id, titre: v.titre, affiche: afficheVideo(ctx, v.cloudinaryId), url: adresseVideo(ctx, v), duree: v.duree, prete: v.preteLe !== null, publiee: v.publiee,
    publieeLe: v.publieeLe?.toISOString() ?? null, creeLe: v.creeLe.toISOString(), articles: v.articles.map((a) => a.produitId), vues: vues.find((x) => x.videoId === v.id)?._sum.vues ?? 0,
  }));
}
const uneAdmin = async (ctx: Contexte, v: VideoLue) => (await versAdmin(ctx, [v]))[0]!;

export const listerVideos = async (ctx: Contexte): Promise<VideoAdmin[]> =>
  versAdmin(ctx, await ctx.base.video.findMany({ where: { supprimeeLe: null, recueLe: { not: null } }, include: AVEC_ARTICLES, orderBy: [{ creeLe: 'desc' }, { id: 'asc' }] }));

async function trouver(base: Tx, id: string): Promise<VideoLue> {
  const v = await base.video.findUnique({ where: { id }, include: AVEC_ARTICLES });
  if (!v || v.supprimeeLe) throw introuvable('Cette vidéo n’existe plus.');
  return v;
}

/** Le téléphone envoie la vidéo droit à Cloudinary : elle ne passe jamais par ce serveur. `id` : reprendre un envoi commencé. */
export async function preparerEnvoi({ base, config, maintenant }: Contexte, id?: string): Promise<EnvoiVideo> {
  if (!config.cloudinary) throw new ErreurApi(503, 'ENVOI_INDISPONIBLE', 'L’envoi de vidéos n’est pas encore réglé sur le serveur.');
  const { cloudName, apiKey, apiSecret } = config.cloudinary;
  const video = id ? await trouver(base, id) : await base.video.create({ data: { cloudinaryId: `${DOSSIER}/videos/${crypto.randomUUID()}`, creeLe: maintenant() } });
  if (video.recueLe) throw new ErreurApi(409, 'PASSAGE_REFUSE', 'Cette vidéo est déjà arrivée.');
  const timestamp = Math.floor(maintenant().getTime() / 1000);
  // Sans « overwrite », une signature qui traîne pourrait remplacer la vidéo par une autre.
  return { id: video.id, cloudName, apiKey, timestamp, publicId: video.cloudinaryId, signature: signer({ overwrite: 'false', public_id: video.cloudinaryId, timestamp }, apiSecret) };
}

/** Ce que Cloudinary dit d'un fichier arrivé. Vérifié avec le vrai service : sans `media_metadata`, il n'y a ni durée, ni codec. */
interface Fiche {
  duration?: number; bytes?: number; width?: number; height?: number; format?: string;
  codec?: string; pix_format?: string; audio_codec?: string;
  eager?: { bytes?: number }[];
}
const lireFiche = (ctx: Contexte, cloudinaryId: string, eager?: string) =>
  demanderCloudinary<Fiche>(ctx, 'video/explicit', { public_id: cloudinaryId, type: 'upload', media_metadata: 'true', ...(eager && { eager }) }, eager ? 180_000 : 15_000);

/** L'envoi est fini. La durée lue par le téléphone ne suffit pas : c'est celle de Cloudinary qui compte. */
export async function recevoirVideo(ctx: Contexte, id: string): Promise<VideoAdmin> {
  const { base, maintenant } = ctx;
  const v = await trouver(base, id);
  if (v.recueLe) return uneAdmin(ctx, v);
  const f = await lireFiche(ctx, v.cloudinaryId);
  if (f === 'absente') throw new ErreurApi(409, 'VIDEO_ABSENTE', 'La vidéo n’est pas arrivée en entier. Touchez « Réessayer ».');
  if (!f?.duration || !f.bytes) throw new ErreurApi(502, 'CLOUDINARY_MUET', 'La vidéo est envoyée, mais sa vérification n’a pas marché. Touchez « Réessayer ».');
  const refus = !f.width || !f.height ? 'Ce fichier n’est pas une vidéo. Choisissez-en une dans votre galerie.' : refusDuree(f.duration) ?? refusPoids(f.bytes);
  if (refus) {
    // Pas effacée du premier coup : la ligne reste, et la tâche de l'heure réessaie.
    if (await effacerMedia(ctx, v.cloudinaryId, 'video')) await base.video.delete({ where: { id } });
    else await base.video.update({ where: { id }, data: { supprimeeLe: new Date(0) } });
    throw new ErreurApi(400, 'VIDEO_REFUSEE', refus);
  }
  const { count } = await base.video.updateMany({
    where: { id, recueLe: null },
    data: { recueLe: maintenant(), duree: f.duration, largeur: f.width, hauteur: f.height, poids: f.bytes, sonore: !!f.audio_codec },
  });
  // La réponse n'attend pas : préparer 30 secondes de vidéo prend du temps. Demandé deux fois en même temps, un seul prépare.
  if (count) void preparerVersion(ctx, id, { fiche: f }).catch((e: unknown) => { ctx.journal.error(resumeErreur(e), 'préparation d’une vidéo'); });
  return uneAdmin(ctx, await trouver(base, id));
}

/** Un fichier que tous les téléphones lisent tel quel. */
const luPartout = (f: Fiche) => f.format === 'mp4' && f.codec === 'h264' && f.pix_format === 'yuv420p';
const reglageDe = (debit: number) => `${FORME}/${FINESSE},br_${debit}k,fps_1-30,vc_h264,ac_aac/f_mp4`;

/**
 * Choisit ce que verront les clientes. Une vidéo déjà légère part telle quelle : la refaire la rendrait deux fois plus lourde (mesuré sur une vidéo de TikTok).
 * Sinon, une version en 720p au plus, jamais agrandie, sous le plafond, et jamais plus lourde que le fichier envoyé.
 */
async function choisirVersion(ctx: Contexte, cloudinaryId: string, f: Fiche): Promise<{ reglage: string; poidsMontre: number } | null> {
  const { bytes: poids = 0, duration: duree = 0 } = f;
  const plafond = OCTETS_PAR_SECONDE * duree;
  if (luPartout(f) && poids <= plafond) return { reglage: ORIGINAL, poidsMontre: poids };
  const debitRecu = Math.floor((poids * 8) / duree / 1000) - SON;
  let dernier: { reglage: string; poidsMontre: number } | null = null;
  for (const part of PARTS) {
    const reglage = reglageDe(Math.max(DEBIT_MIN, Math.round(Math.min(DEBIT, debitRecu) * part)));
    const lu = await lireFiche(ctx, cloudinaryId, reglage);
    const poidsMontre = lu && lu !== 'absente' ? lu.eager?.[0]?.bytes : undefined;
    if (!poidsMontre) return null;
    dernier = { reglage, poidsMontre };
    if (poidsMontre <= Math.min(poids, plafond)) return dernier;
  }
  // Un fichier minuscule, dans un format que tous les téléphones ne lisent pas : mieux vaut un peu plus lourd que muet.
  return dernier && dernier.poidsMontre <= plafond ? dernier : null;
}

/** Cloudinary choisit l'image de la vignette dans la vidéo : jusque-là, il répond 423. Sans cette attente, la boutique montrerait un cadre vide. */
async function attendreAffiche(ctx: Contexte, cloudinaryId: string): Promise<boolean> {
  for (let i = 0; i < 20; i++) {
    if (i) await attendre(3_000, undefined, { ref: false });
    const r = await ctx.reseau(afficheVideo(ctx, cloudinaryId), { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    await r?.body?.cancel();
    if (r?.ok) return true;
    // Toute autre réponse est une vraie panne : le prochain essai verra.
    if (r?.status !== 423) return false;
  }
  return false;
}

const aJour = (v: Pick<VideoLue, 'preteLe' | 'reglage'>) => v.preteLe !== null && v.reglage.endsWith(`/${NUMERO}`);

/** Déjà en ligne avec un ancien réglage, la vidéo reste telle quelle jusqu'à ce que la nouvelle version soit prête. */
async function preparerVersion(ctx: Contexte, id: string, { fiche, essais = ESSAIS }: { fiche?: Fiche; essais?: number[] } = {}): Promise<void> {
  const { base, journal, maintenant, version } = ctx;
  for (const attente of essais) {
    if (attente) await attendre(attente, undefined, { ref: false });
    const v = await base.video.findUnique({ where: { id } });
    if (!v?.recueLe || v.supprimeeLe || aJour(v)) return;
    const f = fiche ?? await lireFiche(ctx, v.cloudinaryId);
    const choix = f && f !== 'absente' ? await choisirVersion(ctx, v.cloudinaryId, f) : null;
    if (choix && await attendreAffiche(ctx, v.cloudinaryId)) {
      await base.video.updateMany({ where: { id }, data: { poidsMontre: choix.poidsMontre, reglage: `${choix.reglage}/${NUMERO}`, preteLe: v.preteLe ?? maintenant() } });
      journal.info({ duree: Math.round(v.duree), recu: v.poids, montre: choix.poidsMontre, original: choix.reglage === ORIGINAL }, 'vidéo prête');
      // Déjà publiée : les pages ouvertes l'apprennent.
      version.changer();
      return;
    }
  }
  journal.warn({ video: id }, 'vidéo pas encore préparée, nouvel essai dans une heure');
}

export async function modifierVideo(ctx: Contexte, id: string, { titre, articles, publiee }: ModifVideo): Promise<VideoAdmin> {
  return uneAdmin(ctx, await ctx.base.$transaction(async (tx) => {
    const v = await trouver(tx, id);
    if (publiee && !v.publiee) await verifierPlace(tx);
    if (publiee && !v.recueLe) throw new ErreurApi(409, 'VIDEO_ABSENTE', 'Attendez la fin de l’envoi avant de publier.');
    if (articles) {
      const connus = await tx.product.count({ where: { id: { in: articles }, statut: { not: 'ARCHIVE' } } });
      if (connus !== articles.length) throw champInvalide('articles', 'Un article choisi n’existe plus. Choisissez-en un autre.');
      await tx.videoProduct.deleteMany({ where: { videoId: id } });
      await tx.videoProduct.createMany({ data: articles.map((produitId, ordre) => ({ videoId: id, produitId, ordre })) });
    }
    // La première publication donne sa place. Masquée puis remise, elle la garde.
    return tx.video.update({ where: { id }, include: AVEC_ARTICLES, data: { titre, publiee, ...(publiee && !v.publieeLe && { publieeLe: ctx.maintenant() }) } });
  }));
}

async function verifierPlace(tx: Tx): Promise<void> {
  if (await tx.video.count({ where: { publiee: true, supprimeeLe: null } }) >= VIDEOS_EN_LIGNE_MAX) {
    throw new ErreurApi(409, 'TROP_DE_VIDEOS', `Vous avez déjà ${VIDEOS_EN_LIGNE_MAX} vidéos en ligne. Masquez-en une ancienne, puis publiez celle-ci.`);
  }
}

export async function supprimerVideo({ base, maintenant }: Contexte, id: string): Promise<void> {
  await base.video.updateMany({ where: { id, supprimeeLe: null }, data: { supprimeeLe: maintenant() } });
}

export async function restaurerVideo(ctx: Contexte, id: string): Promise<VideoAdmin> {
  return uneAdmin(ctx, await ctx.base.$transaction(async (tx) => {
    const v = await tx.video.findUnique({ where: { id } });
    if (!v?.recueLe) throw introuvable('Cette vidéo est déjà effacée.');
    if (v.publiee && v.supprimeeLe) await verifierPlace(tx);
    return tx.video.update({ where: { id }, include: AVEC_ARTICLES, data: { supprimeeLe: null } });
  }));
}

/** Chaque heure : efface pour de bon les vidéos supprimées et les envois abandonnés, et reprend les préparations ratées. */
export async function rangerVideos(ctx: Contexte): Promise<void> {
  const { base, config, journal, maintenant } = ctx;
  if (!config.cloudinary) return;
  const limite = ilYA(maintenant(), GARDE);
  for (const v of await base.video.findMany({ where: { OR: [{ supprimeeLe: { lt: limite } }, { recueLe: null, creeLe: { lt: limite } }] } })) {
    if (await effacerMedia(ctx, v.cloudinaryId, 'video')) await base.video.delete({ where: { id: v.id } });
    else journal.warn({ video: v.id }, 'vidéo pas encore effacée, nouvel essai dans une heure');
  }
  // Une demi-heure de recul : la première préparation est peut-être encore en cours. Pas plus d'un jour : chaque essai compte dans l'offre.
  const enAttente = await base.video.findMany({ where: { recueLe: { lt: ilYA(maintenant(), HEURE / 2), gt: limite }, preteLe: null, supprimeeLe: null }, select: { id: true } });
  for (const { id } of enAttente) await preparerVersion(ctx, id);
  await refaireAnciennes(ctx);
}

/** Après un changement de réglage. Refaire compte dans l'offre : pas au-dessus du seuil d'alerte, et un seul essai par heure. */
async function refaireAnciennes(ctx: Contexte): Promise<void> {
  if ((ctx.quota.part ?? 0) >= QUOTA_ALERTE) return;
  const anciennes = await ctx.base.video.findMany({
    where: { preteLe: { not: null }, supprimeeLe: null, NOT: { reglage: { endsWith: `/${NUMERO}` } } }, orderBy: [{ publiee: 'desc' }, { publieeLe: 'desc' }], select: { id: true },
  });
  for (const { id } of anciennes) await preparerVersion(ctx, id, { essais: [0] });
}
