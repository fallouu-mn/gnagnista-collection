import { useQuery } from '@tanstack/react-query';
import { numeroLocal } from '@gnagnista/shared';
import { type RefObject, useEffect, useState, useSyncExternalStore } from 'react';
import { requetes } from '../donnees/requetes';

export const useReglages = () => useQuery(requetes.reglages()).data;

/** 221783655983 devient « +221 78 365 59 83 ». */
export const numeroAffiche = (n: string) => (/^221\d{9}$/.test(n) ? `+221 ${numeroLocal(n)}` : `+${n}`);

/** Suit une condition de l'écran (« (hover: none) », par exemple). */
export const useMedia = (condition: string) => useSyncExternalStore(
  (rappel) => { const m = matchMedia(condition); m.addEventListener('change', rappel); return () => m.removeEventListener('change', rappel); },
  () => matchMedia(condition).matches,
);

/** Vrai ou faux selon la position de la page. `test` doit être une fonction stable. Lue juste avant l'image suivante : la lire pendant l'affichage obligerait à mettre la page en place deux fois. */
export function useDefilement(test: () => boolean): boolean {
  const [vrai, setVrai] = useState(false);
  useEffect(() => {
    let image = 0;
    const lire = () => { image ||= requestAnimationFrame(() => { image = 0; setVrai(test()); }); };
    lire();
    addEventListener('scroll', lire, { passive: true });
    addEventListener('resize', lire);
    return () => { cancelAnimationFrame(image); removeEventListener('scroll', lire); removeEventListener('resize', lire); };
  }, [test]);
  return vrai;
}

/** Vrai quand la cliente peut voir l'élément : dans l'écran, et page au premier plan. `marge` réduit l'écran, par exemple à sa partie basse. */
export function useAlEcran(element: RefObject<Element | null>, seuil = 0, marge = '0px'): boolean {
  const [alEcran, setAlEcran] = useState(false);
  const [devant, setDevant] = useState(() => !document.hidden);
  useEffect(() => {
    const observateur = new IntersectionObserver((vus) => setAlEcran(vus.at(-1)!.isIntersecting), { threshold: seuil, rootMargin: marge });
    observateur.observe(element.current!);
    const suivre = () => setDevant(!document.hidden);
    document.addEventListener('visibilitychange', suivre);
    return () => { observateur.disconnect(); document.removeEventListener('visibilitychange', suivre); };
  }, [element, seuil, marge]);
  return alEcran && devant;
}

/** Fait quelque chose quand le téléphone a un moment, vite quand même. Rend de quoi annuler. Safari n'a pas requestIdleCallback. */
export function auRepos(faire: () => void): () => void {
  if (typeof requestIdleCallback === 'undefined') { const minuterie = setTimeout(faire, 60); return () => clearTimeout(minuterie); }
  const repos = requestIdleCallback(faire, { timeout: 250 });
  return () => cancelIdleCallback(repos);
}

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

/** Les vidéos et la musique du site passent par Cloudinary (apps/api/src/site.ts). En cas d'échec, cette adresse donne le fichier du site. */
export const secours = (fichier: string) => (/^\/(?!\/)/.test(fichier) ? `${fichier}?secours` : null);
