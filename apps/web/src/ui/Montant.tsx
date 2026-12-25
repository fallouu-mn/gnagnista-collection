import { fcfa } from '@gnagnista/shared';
import { useEffect, useRef } from 'react';
import { useReduit } from './useReduit';

const DUREE = 450;
/** Dernier montant montré, par endroit : en revenant, les chiffres ne défilent que s'il a changé. */
const montres = new Map<string, number>();

/** Les chiffres défilent jusqu'au nouveau montant. Les lecteurs d'écran lisent seulement le vrai total. */
export function Montant({ montant, ou, testId }: { montant: number; /** Nom de l'endroit, pour se souvenir du dernier montant. */ ou: string; testId?: string }) {
  const chiffres = useRef<HTMLSpanElement>(null);
  const reduit = useReduit();
  useEffect(() => {
    // Gardé ici : si on quitte l'écran pendant le défilement, une dernière image peut encore passer après son départ.
    const place = chiffres.current!;
    const ecrire = (n: number) => { montres.set(ou, n); place.textContent = fcfa(n); };
    const de = montres.get(ou) ?? 0;
    if (reduit || de === montant) { ecrire(montant); return; }
    let debut = 0;
    let image = requestAnimationFrame(function pas(t) {
      debut ||= t;
      const part = Math.min(1, (t - debut) / DUREE);
      // Par centaines, sinon les derniers chiffres clignotent.
      ecrire(part === 1 ? montant : Math.round((de + (montant - de) * (1 - (1 - part) ** 3)) / 100) * 100);
      if (part < 1) image = requestAnimationFrame(pas);
    });
    return () => cancelAnimationFrame(image);
  }, [montant, ou, reduit]);
  return <><span className="sr-only" data-testid={testId}>{fcfa(montant)}</span><span ref={chiffres} aria-hidden="true" className="tabular-nums" /></>;
}
