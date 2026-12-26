import { create } from 'zustand';

/**
 * Le bouton pause de l'accueil, pour les vidéos et la bande défilante. Gardé d'une page à l'autre, jusqu'au prochain chargement.
 * `demandees` : la cliente a lancé elle-même les vidéos, elles jouent même en économie de données.
 */
export const useAnimations = create<{ pause: boolean; demandees: boolean }>(() => ({ pause: false, demandees: false }));
