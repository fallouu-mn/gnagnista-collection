import { create } from 'zustand';

/** Le lecteur couvre tout l'écran : les vidéos de décor s'arrêtent derrière lui. Deux à la fois fatiguent un petit téléphone. */
export const useLecteur = create<{ ouvert: boolean }>(() => ({ ouvert: false }));

/** Dans l'adresse de la page : le bouton Retour du téléphone ferme donc la vidéo. */
export const PARAMETRE = 'video';
/** Gardé avec la page dans l'historique : la vidéo a été ouverte d'ici, fermer revient en arrière. */
export const OUVERTE_ICI = { lecteur: true };
