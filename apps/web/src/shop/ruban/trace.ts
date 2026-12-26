/** Où passe le ruban, mesuré depuis le haut de la page d'accueil. */
export interface Reperes {
  largeur: number;
  telephone: boolean;
  nouveautes: { haut: number; hauteur: number; /** Bord gauche de la grille. */ gauche: number; /** Bas du dernier article. */ bas: number };
  etapes: { haut: number; /** Bas de la dernière étape. */ bas: number };
  noeud: { gauche: number; haut: number; largeur: number };
}

/** Il longe les nouveautés, traverse vers la droite, puis descend jusqu'au message de commande. */
export function tracer({ largeur: L, telephone, nouveautes: n, etapes, noeud }: Reperes): string {
  const xNoeud = noeud.gauche + noeud.largeur / 2;
  const yNoeud = noeud.haut;
  // Une seule colonne : il descend le long du bord et ne tourne que dans les espaces vides, jamais sur un texte ou un prix.
  const colonne = noeud.largeur > L * 0.6;
  const bord = telephone ? 3 : colonne ? 12 : Math.max(14, n.gauche / 2);
  const bas = n.haut + n.hauteur - (colonne ? 34 : 60);
  const droite = colonne ? L - (telephone ? 6 : 15) : noeud.gauche - L * 0.035;
  const y1 = n.haut;
  const y2 = etapes.haut;
  // Le message commence tout en haut de la section : pas la place de le contourner, on y descend droit.
  const fin = yNoeud - y2 < 240
    ? [`C ${L * 0.6} ${yNoeud - 30}, ${xNoeud - L * 0.1} ${yNoeud - 60}, ${xNoeud} ${yNoeud - 8}`]
    : [
      `C ${L * 0.6} ${y2 + 60}, ${droite} ${y2 - 10}, ${droite} ${y2 + 90}`,
      ...(colonne
        ? [`L ${droite} ${etapes.bas}`, `C ${droite} ${etapes.bas + (yNoeud - etapes.bas) * 0.75}, ${xNoeud + L * 0.23} ${etapes.bas + 4}, ${xNoeud} ${yNoeud - 8}`]
        : [`L ${droite} ${Math.max(y2 + 100, yNoeud - 130)}`, `C ${droite} ${yNoeud - 60}, ${xNoeud - 90} ${yNoeud - 90}, ${xNoeud} ${yNoeud - 8}`]),
    ];
  return [
    `M ${L * 1.04} ${y1 + 26}`,
    `C ${L * 0.7} ${y1 - 10}, ${L * 0.55} ${y1 + 74}, ${L * 0.3} ${y1 + 40}`,
    `S ${bord} ${y1 + 24}, ${bord} ${y1 + (colonne ? 84 : 150)}`,
    `L ${bord} ${colonne ? n.bas : bas - 120}`,
    `C ${bord} ${bas + 10}, ${L * 0.25} ${bas + 24}, ${L * 0.4} ${bas}`,
    `S ${L * 0.62} ${bas - 10}, ${L * 0.6} ${y1 + n.hauteur + 30}`,
    `L ${L * 0.6} ${y2 - 30}`,
    ...fin,
  ].join(' ');
}

/** Hauteur du tracé à intervalles réguliers, jamais décroissante. Calculée ici : demander chaque point au navigateur figeait un petit téléphone. */
export function hauteursDe(chemin: string, intervalles: number): number[] {
  const PAS = 24;
  // Des points rapprochés le long du tracé, avec la distance parcourue.
  const points: { y: number; d: number }[] = [];
  let [x, y, d] = [0, 0, 0];
  let poignee: [number, number] = [0, 0];
  const aller = (nx: number, ny: number) => { d += points.length ? Math.hypot(nx - x, ny - y) : 0; [x, y] = [nx, ny]; points.push({ y, d }); };
  for (const [, lettre, suite] of chemin.matchAll(/([MLCS])([^MLCS]*)/g)) {
    const n = suite!.split(/[\s,]+/).filter(Boolean).map(Number);
    if (lettre === 'M' || lettre === 'L') { aller(n[0]!, n[1]!); poignee = [x, y]; continue; }
    // S reprend la poignée précédente, en miroir.
    const [ax, ay, bx, by, fx, fy] = (lettre === 'S' ? [2 * x - poignee[0], 2 * y - poignee[1], ...n] : n) as [number, number, number, number, number, number];
    const [dx, dy] = [x, y];
    for (let i = 1; i <= PAS; i++) {
      const t = i / PAS;
      const u = 1 - t;
      const sur = (p0: number, p1: number, p2: number, p3: number) => u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
      aller(sur(dx, ax, bx, fx), sur(dy, ay, by, fy));
    }
    poignee = [bx, by];
  }
  let k = 0;
  let max = -Infinity;
  return Array.from({ length: intervalles + 1 }, (_, i) => {
    const voulue = (d * i) / intervalles;
    while (k < points.length - 2 && points[k + 1]!.d < voulue) k++;
    const [a, b] = [points[k]!, points[k + 1] ?? points[k]!];
    max = Math.max(max, a.y + (b.y - a.y) * Math.min(1, (voulue - a.d) / (b.d - a.d || 1)));
    return max;
  });
}

/** Part du ruban déjà dessinée quand l'écran arrive à `y`. `hauteurs` : hauteur du tracé à intervalles réguliers, jamais décroissante. */
export function partDessinee(hauteurs: number[], y: number): number {
  const i = hauteurs.findIndex((h) => h > y);
  if (i < 0) return 1;
  if (i === 0) return 0;
  const avant = hauteurs[i - 1]!;
  return (i - 1 + (y - avant) / (hauteurs[i]! - avant || 1)) / (hauteurs.length - 1);
}
