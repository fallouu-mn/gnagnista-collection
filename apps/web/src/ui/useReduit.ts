import { useSyncExternalStore } from 'react';

const REDUIT = '(prefers-reduced-motion: reduce)';
const suivre = (rappel: () => void) => { const m = matchMedia(REDUIT); m.addEventListener('change', rappel); return () => m.removeEventListener('change', rappel); };

/** Vrai si la personne a réduit les animations sur son appareil. */
export const useReduit = (): boolean => useSyncExternalStore(suivre, () => matchMedia(REDUIT).matches);
