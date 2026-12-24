/** Où passe le ruban, mesuré depuis le haut de la page d'accueil. */
export interface Reperes {
  largeur: number;
  telephone: boolean;
  nouveautes: { haut: number; hauteur: number; /** Bord gauche de la grille. */ gauche: number };
  etapes: { haut: number };
  noeud: { gauche: number; haut: number; largeur: number };
}

/** Il longe les nouveautés, traverse vers la droite, puis descend jusqu'au message de commande. */
export function tracer({ largeur: L, telephone, nouveautes: n, etapes, noeud }: Reperes): string {
  const xNoeud = noeud.gauche + noeud.largeur / 2;
  const yNoeud = noeud.haut;
  const bord = telephone ? 3 : Math.max(14, n.gauche / 2);
  const bas = n.haut + n.hauteur - (telephone ? 34 : 60);
  // Une seule colonne : il descend le long du bord, pas sur le texte.
  const colonne = noeud.largeur > L * 0.6;
  const droite = colonne ? L - (telephone ? 6 : 15) : noeud.gauche - L * 0.035;
  const y1 = n.haut;
  const y2 = etapes.haut;
  // Le message commence tout en haut de la section : pas la place de le contourner, on y descend droit.
  const fin = yNoeud - y2 < 240
    ? [`C ${L * 0.6} ${yNoeud - 30}, ${xNoeud - L * 0.1} ${yNoeud - 60}, ${xNoeud} ${yNoeud - 8}`]
    : [
      `C ${L * 0.6} ${y2 + 60}, ${droite} ${y2 - 10}, ${droite} ${y2 + 90}`,
      `L ${droite} ${Math.max(y2 + 100, yNoeud - 130)}`,
      `C ${droite} ${yNoeud - 60}, ${xNoeud + (colonne ? 90 : -90)} ${yNoeud - 90}, ${xNoeud} ${yNoeud - 8}`,
    ];
  return [
    `M ${L * 1.04} ${y1 + 26}`,
    `C ${L * 0.7} ${y1 - 10}, ${L * 0.55} ${y1 + 74}, ${L * 0.3} ${y1 + 40}`,
    `S ${bord} ${y1 + 24}, ${bord} ${y1 + 150}`,
    `L ${bord} ${bas - 120}`,
    `C ${bord} ${bas + 10}, ${L * 0.25} ${bas + 24}, ${L * 0.4} ${bas}`,
    `S ${L * 0.62} ${bas - 10}, ${L * 0.6} ${y1 + n.hauteur + 30}`,
    `L ${L * 0.6} ${y2 - 30}`,
    ...fin,
  ].join(' ');
}

/** Part du ruban déjà dessinée quand l'écran arrive à `y`. `hauteurs` : hauteur du tracé à intervalles réguliers, jamais décroissante. */
export function partDessinee(hauteurs: number[], y: number): number {
  const i = hauteurs.findIndex((h) => h > y);
  if (i < 0) return 1;
  if (i === 0) return 0;
  const avant = hauteurs[i - 1]!;
  return (i - 1 + (y - avant) / (hauteurs[i]! - avant || 1)) / (hauteurs.length - 1);
}
