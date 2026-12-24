import { useEffect } from 'react';

/** Après un refus, amène à l'écran le premier message : sinon il peut rester caché sous les boutons ou plus haut dans la page. */
export function useVoirErreur(erreurs: Record<string, string | undefined> | string | undefined): void {
  useEffect(() => {
    if (!erreurs || (typeof erreurs === 'object' && !Object.values(erreurs).some(Boolean))) return;
    const doux = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelector('main [role=alert]:not(:empty)')?.scrollIntoView({ block: 'center', behavior: doux ? 'smooth' : 'auto' });
  }, [erreurs]);
}
