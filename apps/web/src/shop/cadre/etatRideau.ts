import { create } from 'zustand';

declare global {
  /** Posées par public/rideau.js : le rideau commence à monter, puis il est parti. Absentes s'il ne s'est pas montré. */
  interface Window { rideauLeve?: Promise<void>; rideauParti?: Promise<void> }
}

const rideau = () => document.getElementById('rideau');
const depart = () => { const r = rideau(); return !r ? 'fini' : 'leve' in r.dataset ? 'monte' : 'baisse'; };

/** À chaque vrai chargement de l'accueil, 1,8 seconde au plus. Animations réduites : un fondu. Il part tout seul : le titre, les vidéos, les panneaux et la musique attendent leur tour derrière lui. */
export const useRideau = create<{ etat: 'baisse' | 'monte' | 'fini' }>(() => ({ etat: depart() }));
void window.rideauLeve?.then(() => { if (useRideau.getState().etat === 'baisse') useRideau.setState({ etat: 'monte' }); });
void window.rideauParti?.then(() => useRideau.setState({ etat: 'fini' }));

/** Une panne : plus rien à dévoiler, l'explication doit se voir. */
export function retirerRideau(): void {
  rideau()?.remove();
  document.body.style.overflow = '';
  useRideau.setState({ etat: 'fini' });
}
