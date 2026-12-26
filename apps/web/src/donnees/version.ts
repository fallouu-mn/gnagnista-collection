/** Le numéro de la boutique, donné par le serveur avec chaque lecture. Quand il bouge, ce qui est affiché est peut-être ancien. */
let connu: string | null = null;
/** Le rang de la demande qui a donné ce numéro. */
let rangConnu = 0;
let rangs = 0;
let relire: (() => void) | null = null;

/** À prendre au départ d'une demande : deux réponses peuvent arriver dans le désordre. */
export const prendreRang = (): number => ++rangs;

export function noterVersion(version: string, rang: number): void {
  if (version === connu) {
    rangConnu = Math.max(rangConnu, rang);
    return;
  }
  const premiere = connu === null;
  if (rang >= rangConnu) {
    connu = version;
    rangConnu = rang;
  }
  // Même en retard : cette réponse a rempli l'écran avec d'anciennes données.
  if (!premiere) relire?.();
}

/** Une seule écoute, celle de la boutique ouverte. Rend de quoi arrêter. */
export function surChangement(faire: () => void): () => void {
  relire = faire;
  return () => { if (relire === faire) relire = null; };
}
