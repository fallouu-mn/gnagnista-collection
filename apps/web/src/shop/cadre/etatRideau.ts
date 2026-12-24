import { create } from 'zustand';
import { memoire } from '../outils';

/** Une seule fois par visite, et jamais si les animations sont réduites. */
const aMontrer = () => memoire.lire('gc-rideau', 'session') !== '1' && !matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Le titre, les panneaux et la musique attendent leur tour derrière lui. */
export const useRideau = create<{ etat: 'baisse' | 'monte' | 'fini' }>(() => ({ etat: aMontrer() ? 'baisse' : 'fini' }));
