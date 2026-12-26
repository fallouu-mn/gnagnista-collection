/** Les vidéos d'ouverture : celles de la vendeuse, ou celles du site tant qu'elle n'en a mis aucune. */
import type { Accueil } from './contrat';

type Videos = Accueil['videos'];

/** Livrées avec le site (apps/web/public). Elles ne sont écrites dans aucune base : la première vidéo de la vendeuse les remplace. */
export const VIDEOS_DEPART: Videos = [
  { id: '/videos/v1.mp4', affiche: '/photos/p1.jpg', lien: '/produit/robe-awa-leopard' },
  { id: '/videos/v2.mp4', affiche: '/photos/p2.jpg', lien: '/produit/ensemble-sira-rouge' },
  { id: '/videos/v3.mp4', affiche: '/photos/p3.jpg', lien: '/produit/ensemble-mame-jaune' },
];

const articleVise = (lien: string | null): string | undefined => /^\/produit\/([^/?#]+)/.exec(lien ?? '')?.[1];

/** Les articles vers lesquels mènent ces vidéos, ou celles du site si la liste est vide. */
export const articlesDesVideos = (choisies: Videos): string[] =>
  (choisies.length ? choisies : VIDEOS_DEPART).flatMap((v) => articleVise(v.lien) ?? []);

/** Ce que la boutique reçoit. Un article supprimé, masqué ou jamais créé : le lien mène à la boutique, jamais à une page introuvable. */
export function videosMontrees(choisies: Videos, enLigne: (slug: string) => boolean): Videos {
  return (choisies.length ? choisies : VIDEOS_DEPART).map((v) => {
    const slug = articleVise(v.lien);
    return slug === undefined || enLigne(slug) ? v : { ...v, lien: '/boutique' };
  });
}
