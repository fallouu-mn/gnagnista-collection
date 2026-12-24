import { fcfa } from '@gnagnista/shared';
import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

/** Gardé entre deux ouvertures : les chiffres ne défilent que si le montant a changé. */
let affiche = 0;

/** Les chiffres défilent jusqu'au nouveau montant. Les lecteurs d'écran lisent seulement le vrai total. */
export function Total({ montant }: { montant: number }) {
  const chiffres = useRef<HTMLSpanElement>(null);
  const reduit = useReducedMotion();
  useEffect(() => {
    const ecrire = (n: number) => { affiche = n; if (chiffres.current) chiffres.current.textContent = fcfa(n); };
    if (reduit || affiche === montant) { ecrire(montant); return; }
    // Par centaines, sinon les derniers chiffres clignotent.
    const course = animate(affiche, montant, { duration: 0.45, ease: 'easeOut', onUpdate: (n) => ecrire(Math.round(n / 100) * 100), onComplete: () => ecrire(montant) });
    return () => course.stop();
  }, [montant, reduit]);
  return (
    <b className="font-titre text-[34px] leading-none font-normal whitespace-nowrap tabular-nums">
      <span className="sr-only" data-testid="total">{fcfa(montant)}</span>
      <span ref={chiffres} aria-hidden="true" />
    </b>
  );
}
