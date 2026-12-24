import { useReducedMotion } from 'motion/react';
import { useEffect } from 'react';
import { useMedia } from '../outils';

const PAS = 2200;

/** Assez visible pour qu'on le regarde : entier, ou au milieu de l'écran pour une très grande photo. */
function regarde(carte: Element): boolean {
  const b = carte.firstElementChild!.getBoundingClientRect();
  const h = innerHeight;
  return (b.top > 40 && b.bottom < h - 40) || (b.top < h * 0.35 && b.bottom > h * 0.65);
}

/** Sans souris, la deuxième photo se dévoile toute seule, un article à la fois. */
export function useDevoilement(): void {
  const doigt = useMedia('(hover: none)');
  const reduit = useReducedMotion();
  useEffect(() => {
    if (!doigt || reduit) return;
    let actuelle: Element | undefined;
    const suivante = () => {
      if (document.hidden || document.getElementById('racine')?.inert) return;
      const cartes = [...document.querySelectorAll('main [data-carte]')].filter(regarde);
      actuelle?.removeAttribute('data-vu');
      actuelle = cartes[(actuelle ? cartes.indexOf(actuelle) + 1 : 0) % cartes.length];
      actuelle?.setAttribute('data-vu', '');
    };
    const minuterie = setInterval(suivante, PAS);
    return () => { clearInterval(minuterie); actuelle?.removeAttribute('data-vu'); };
  }, [doigt, reduit]);
}
