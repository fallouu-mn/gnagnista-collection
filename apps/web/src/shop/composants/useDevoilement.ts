import { useEffect } from 'react';
import { useMedia } from '../outils';
import { useReduit } from '../../ui';

const PAS = 2200;

/** Sans deuxième photo, ou tant qu'elle n'est pas arrivée, l'article ne prend pas de tour : l'écran resterait 2 s sans rien montrer. */
function aDeuxPhotos(carte: Element): boolean {
  const deux = carte.querySelector<HTMLImageElement>('img + img');
  return !!deux?.complete && deux.naturalWidth > 0;
}

/** Assez visible pour qu'on le regarde : entier, ou au milieu de l'écran pour une très grande photo. */
function regarde(carte: Element): boolean {
  const b = carte.firstElementChild!.getBoundingClientRect();
  const h = innerHeight;
  return (b.top > 40 && b.bottom < h - 40) || (b.top < h * 0.35 && b.bottom > h * 0.65);
}

/** La deuxième photo est cachée : le navigateur ne la charge pas de lui-même. Elle part dès que l'article est regardé, pour être là à son tour. */
function preparer(): void {
  document.querySelectorAll<HTMLImageElement>('main [data-carte] img + img[loading=lazy]').forEach((deux) => {
    if (regarde(deux.closest('[data-carte]')!)) deux.loading = 'eager';
  });
}

/** Sans souris, la deuxième photo se dévoile toute seule, un article à la fois. */
export function useDevoilement(): void {
  const doigt = useMedia('(hover: none)');
  const reduit = useReduit();
  useEffect(() => {
    if (!doigt || reduit) return;
    let actuelle: Element | undefined;
    const suivante = () => {
      if (document.hidden || document.getElementById('racine')?.inert) return;
      const cartes = [...document.querySelectorAll('main [data-carte]')].filter((c) => aDeuxPhotos(c) && regarde(c));
      actuelle?.removeAttribute('data-vu');
      actuelle = cartes[(actuelle ? cartes.indexOf(actuelle) + 1 : 0) % cartes.length];
      actuelle?.setAttribute('data-vu', '');
    };
    const minuterie = setInterval(suivante, PAS);
    const avance = setInterval(preparer, PAS / 4);
    return () => { clearInterval(minuterie); clearInterval(avance); actuelle?.removeAttribute('data-vu'); };
  }, [doigt, reduit]);
}
