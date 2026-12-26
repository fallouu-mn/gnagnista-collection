/** « Nouveautés en vidéo » : les mêmes règles pour le téléphone de la vendeuse, le serveur et la boutique. */
import type { ProduitCarte } from './contrat';

export const VIDEO_DUREE_MAX = 30;
/** Les téléphones arrondissent : une vidéo « de 30 secondes » en dure parfois un peu plus. */
export const VIDEO_DUREE_TOLEREE = 31;
/** La limite de Cloudinary pour un fichier, sur l'offre gratuite. */
export const VIDEO_POIDS_MAX = 100 * 1024 * 1024;
export const VIDEO_ARTICLES_MAX = 3;
export const VIDEOS_EN_LIGNE_MAX = 20;
/** L'accueil montre les plus récentes. Les autres se voient en glissant d'une vidéo à l'autre. */
export const VIDEOS_ACCUEIL = 10;

/** Part de l'offre Cloudinary déjà prise, en pour cent. */
export const QUOTA_ALERTE = 70;
/** Au-delà, les vidéos s'arrêtent : ce qui reste est pour les photos du site. */
export const QUOTA_ECONOMIE = 90;
export const MESSAGE_QUOTA = 'Vos vidéos sont très regardées ce mois-ci. Prévenez Fallou.';

const EN_MOTS = ['', '', 'deux', 'trois', 'quatre'];

/** Ce qui ne va pas avec la durée, en secondes, ou null. */
export function refusDuree(duree: number): string | null {
  if (duree <= VIDEO_DUREE_TOLEREE) return null;
  // Jamais « 31 » dans un refus : 31 secondes sont acceptées.
  const secondes = Math.max(VIDEO_DUREE_TOLEREE + 1, Math.round(duree));
  const debut = `Votre vidéo dure ${secondes} secondes. Le maximum est ${VIDEO_DUREE_MAX}.`;
  const parts = EN_MOTS[Math.ceil(secondes / VIDEO_DUREE_MAX)];
  return parts ? `${debut} Coupez-la en ${parts} dans votre galerie, puis ajoutez les ${parts} parties.`
    : `${debut} Dans votre galerie, gardez le plus beau moment, puis ajoutez-le.`;
}

export function refusPoids(octets: number): string | null {
  if (octets <= VIDEO_POIDS_MAX) return null;
  return `Votre vidéo pèse ${Math.ceil(octets / 1024 / 1024)} Mo. Le maximum est 100. Dans les réglages de l’appareil photo, choisissez 1080p au lieu de 4K, puis filmez de nouveau.`;
}

type Vendable = Pick<ProduitCarte, 'pourcentage' | 'stockTotal'>;
const enStock = (p: Vendable) => p.stockTotal > 0;

/** La plus forte réduction parmi les articles qui se vendent encore. 0 : aucune promo à montrer. */
export const reductionVideo = (articles: Vendable[]): number => Math.max(0, ...articles.filter(enStock).map((p) => p.pourcentage));

/** L'article à ouvrir quand un seul peut l'être : le premier qui se vend encore. */
export const articlePrincipal = <T extends Vendable>(articles: T[]): T | undefined => articles.find(enStock) ?? articles[0];
