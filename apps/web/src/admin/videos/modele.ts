import type { ModifVideo, ProduitAdmin, VideoAdmin } from '@gnagnista/shared';
import { dateLongue } from '../outils';

export type Saisie = Required<ModifVideo>;
export const saisieDe = ({ titre, articles, publiee }: Pick<VideoAdmin, 'titre' | 'articles' | 'publiee'>): Saisie => ({ titre, articles, publiee });

/** Son titre, sinon ses articles, sinon sa date. */
export function nomVideo(v: Pick<VideoAdmin, 'titre' | 'articles' | 'creeLe'>, produits: ProduitAdmin[]): string {
  const noms = v.articles.flatMap((id) => produits.find((p) => p.id === id)?.nom ?? []);
  return v.titre || noms.join(', ') || `Vidéo du ${dateLongue(v.creeLe)}`;
}

/** Passé ce délai, la préparation a raté : le serveur la reprend chaque heure. */
const TROP_LONG = 15 * 60_000;
export const enRetard = (v: Pick<VideoAdmin, 'prete' | 'creeLe'>, maintenant = Date.now()): boolean => !v.prete && maintenant - Date.parse(v.creeLe) > TROP_LONG;
