/** Tracés de la maquette, sur une grille de 24. */
const TRACES = {
  accueil: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  cintre: 'M12 8V6.5a2 2 0 1 1 2-2M12 8l9 7.5c1 1 .4 2.5-1 2.5H4c-1.4 0-2-1.5-1-2.5z',
  etiquette: 'M4 12V4h8l8.500 8.500-8 8zM8 8h.01',
  message: 'M4 20l1.300-4.200A8 8 0 1 1 8.600 19zM9 10.500h6M9 13.500h4',
  panier: 'M5 8h14l1 13H4zM8.500 10V7a3.500 3.500 0 0 1 7 0v3',
  compte: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.500 20.500c.6-4 3.600-6 7.500-6s6.900 2 7.500 6',
  coche: 'm5 12.500 4.500 4.500L19 7.500',
  fermer: 'M6 6l12 12M18 6 6 18',
  menu: 'M4 7h16M4 12h16M4 17h16',
  precedente: 'M5 15l7-7 7 7',
  suivante: 'M5 9l7 7 7-7',
  retour: 'M15 5l-7 7 7 7',
  cloche: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4',
  son: 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11',
  muet: 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5',
  partage: 'M12 15V3.500M7.500 8 12 3.500 16.500 8M5 13v6.500h14V13',
  pause: 'M9 6v12M15 6v12',
  lecture: 'M8 5.500v13l10-6.500z',
  plus: 'M12 6v12M6 12h12',
  moins: 'M6 12h12',
} as const;

export type NomIcone = keyof typeof TRACES;

/** Toujours décorative : le nom de l'action se met sur le bouton, avec aria-label. */
export function Icone({ nom, taille = 24, className }: { nom: NomIcone; taille?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={taille} height={taille} className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={TRACES[nom]} />
    </svg>
  );
}
