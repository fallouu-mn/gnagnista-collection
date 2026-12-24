import { useQuery } from '@tanstack/react-query';
import { numeroLocal } from '@gnagnista/shared';
import { useSyncExternalStore } from 'react';
import { requetes } from '../donnees/requetes';

export const useReglages = () => useQuery(requetes.reglages()).data;

/** 221783655983 devient « +221 78 365 59 83 ». */
export const numeroAffiche = (n: string) => (/^221\d{9}$/.test(n) ? `+221 ${numeroLocal(n)}` : `+${n}`);

/** Suit une condition de l'écran (« (hover: none) », par exemple). */
export const useMedia = (condition: string) => useSyncExternalStore(
  (rappel) => { const m = matchMedia(condition); m.addEventListener('change', rappel); return () => m.removeEventListener('change', rappel); },
  () => matchMedia(condition).matches,
);

const surDefilement = (rappel: () => void) => {
  addEventListener('scroll', rappel, { passive: true });
  addEventListener('resize', rappel);
  return () => { removeEventListener('scroll', rappel); removeEventListener('resize', rappel); };
};
/** Vrai ou faux selon la position de la page. `test` doit être une fonction stable. */
export const useDefilement = (test: () => boolean) => useSyncExternalStore(surDefilement, test);

/** Le navigateur peut refuser de garder (navigation privée) : on continue sans. */
export const memoire = {
  lire(cle: string, ou: 'local' | 'session' = 'local'): string | null {
    try { return (ou === 'local' ? localStorage : sessionStorage).getItem(cle); } catch { return null; }
  },
  ecrire(cle: string, valeur: string | null, ou: 'local' | 'session' = 'local'): void {
    try {
      const m = ou === 'local' ? localStorage : sessionStorage;
      if (valeur === null) m.removeItem(cle);
      else m.setItem(cle, valeur);
    } catch { /* rien à garder */ }
  },
};
