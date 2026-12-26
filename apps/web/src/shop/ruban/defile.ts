/** Distances en unités du dessin, le long de la vague. */
export interface Repere { debut: number; largeur: number }

/** De part et d'autre de la vague : un mot y est entièrement hors de l'écran. */
const MARGE = 150;
/** Assez de points pour que la courbe paraisse lisse entre deux. */
const POINTS = 48;

/** Range les mots l'un derrière l'autre, avec assez de copies pour couvrir la vague pendant tout un tour. `depart` : part du trajet déjà faite par le mot au premier instant. */
export function placer(motif: Repere[], largeur: number, longueur: number): { tour: number; places: { mot: number; depart: number }[] } {
  const copies = Math.ceil((longueur + 2 * MARGE) / largeur);
  const tour = copies * largeur;
  const places = Array.from({ length: copies }, (_, copie) => motif.map((r, mot) => {
    const milieu = copie * largeur + r.debut + r.largeur / 2;
    return { mot, depart: (((tour - MARGE - milieu) / tour) % 1 + 1) % 1 };
  })).flat();
  return { tour, places };
}

/** Le trajet d'un mot pendant un tour, de droite à gauche. Le même pour tous. Hors de la vague, il continue tout droit. */
export function trajet(point: (distance: number) => { x: number; y: number }, longueur: number, tour: number): { x: number; y: number; angle: number; offset: number }[] {
  const pose = (d: number) => {
    const ici = Math.min(longueur, Math.max(0, d));
    const [a, b] = [point(Math.max(0, ici - 1)), point(Math.min(longueur, ici + 1))];
    const { x, y } = point(ici);
    const pente = Math.atan2(b.y - a.y, b.x - a.x);
    return { x: x + (d - ici) * Math.cos(pente), y: y + (d - ici) * Math.sin(pente), angle: (pente * 180) / Math.PI, offset: (tour - MARGE - d) / tour };
  };
  return [tour - MARGE, ...Array.from({ length: POINTS + 1 }, (_, i) => longueur * (1 - i / POINTS)), -MARGE].map(pose);
}
