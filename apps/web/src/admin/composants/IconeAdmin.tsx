/** Tracés propres à l'admin, repris de la maquette. Les autres viennent de src/ui. */
const TRACES = {
  corbeille: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  monter: 'M12 19V5M6 11l6-6 6 6',
  descendre: 'M12 5v14M6 13l6 6 6-6',
  deplacer: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  suite: 'M9 5l7 7-7 7',
} as const;

export function IconeAdmin({ nom, taille = 22, epaisseur = 1.8 }: { nom: keyof typeof TRACES; taille?: number; epaisseur?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={taille} height={taille} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={epaisseur} strokeLinecap="round" strokeLinejoin="round">
      <path d={TRACES[nom]} />
    </svg>
  );
}
