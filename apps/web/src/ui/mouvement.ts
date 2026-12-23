/** Courbes et durées de la maquette, pour Motion (en secondes). */
export const DOUX = [0.22, 1, 0.36, 1] as const;
export const PILE = [0.7, 0, 0.2, 1] as const;

export const DUREE = { bouton: 0.2, ombre: 0.35, toast: 0.48, toastSortie: 0.32, panneau: 0.5 } as const;
/** Animations réduites : un simple fondu. */
export const FONDU = { duration: 0.15 } as const;
