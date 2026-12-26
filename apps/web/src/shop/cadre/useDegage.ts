import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';

/** `large` : avec son nom. `rond` : l'icône seule, dans la marge de la page. `cache` : même la marge est prise, il attend. */
export type Forme = 'large' | 'rond' | 'cache';

/** Tailles en pixels, les mêmes que dans shop.css (« Boutons flottants »). */
const HAUT = 56;
const BORD = 22;
/** L'air autour du bouton. */
const AIR = 4;
/** Plus petit que la plus petite ligne de texte : rien ne passe entre deux points. */
const PAS = 13;
const FLOTTANTS = '[data-flottant], [data-musique], header, nav, [role=dialog], [role=status][aria-label=Messages]';

interface Cadre { x: number; y: number; l: number; h: number }

/** D'un bord à l'autre, les deux compris : une ligne qui ne touche que le bas compte aussi. */
const points = (debut: number, taille: number): number[] => [...Array.from({ length: Math.ceil(taille / PAS) }, (_, i) => debut + i * PAS), debut + taille];

/** Un texte, un prix ou un bouton est-il dans ce cadre ? Une photo ou une vidéo ne compte pas. */
function occupe({ x, y, l, h }: Cadre): boolean {
  const touche = (r: DOMRect) => r.width > 1 && r.right > x && r.left < x + l && r.bottom > y && r.top < y + h;
  const vus = new Set<Element>();
  for (const px of points(x, l)) for (const py of points(y, h)) for (const e of document.elementsFromPoint(px, py)) vus.add(e);
  for (const e of vus) {
    if (e.closest(FLOTTANTS)) continue;
    // Une photo ou une vidéo entière peut être un lien : seuls les vrais boutons comptent.
    const b = e.getBoundingClientRect();
    if (e.matches('button, input, select, a') && b.height <= 80 && b.width <= 400) return true;
    // Un titre qui monte derrière son cache : sa place finale compte dès le départ.
    if (e.matches('.ligne')) {
      const mots = document.createRange();
      mots.selectNodeContents(e.firstElementChild!);
      const r = mots.getBoundingClientRect();
      if (r.right > x && r.left < x + l) return true;
    }
    for (const n of e.childNodes) {
      if (n.nodeType !== Node.TEXT_NODE || !n.textContent!.trim()) continue;
      const texte = document.createRange();
      texte.selectNodeContents(n);
      if ([...texte.getClientRects()].some(touche)) return true;
    }
  }
  return false;
}

/** La place d'un bouton du bas de l'écran, dès la tablette : il ne couvre jamais un texte, un prix ou un bouton. `largeur` : la sienne, en entier. */
export function useDegage(cote: 'gauche' | 'droite', largeur: number): Forme {
  const [forme, setForme] = useState<Forme>('large');
  const { pathname } = useLocation();
  useEffect(() => {
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    let dernier = 0;
    const ou = (l: number, h: number, marge: number): Cadre => ({ x: cote === 'gauche' ? marge : document.documentElement.clientWidth - marge - l, y: innerHeight - BORD - (HAUT + h) / 2, l, h });
    const regarder = () => {
      dernier = performance.now();
      // Au téléphone, aucun bouton ne flotte. Panneau ouvert, la page derrière ne compte plus.
      if (innerWidth <= 760 || document.getElementById('racine')?.inert) return;
      // Fiche, sur tablette : Musique est à droite, en rond de 56, au-dessus du bouton d'achat (shop.css). Les prix et les tailles lui laissent sa colonne, le reste de la page non.
      const achat = cote === 'gauche' && parseFloat(getComputedStyle(document.body).getPropertyValue('--achat'));
      if (achat) { setForme(occupe({ x: document.documentElement.clientWidth - 12 - HAUT, y: innerHeight - BORD - achat - HAUT, l: HAUT, h: HAUT }) ? 'cache' : 'large'); return; }
      const marge = Math.min(56, Math.max(18, innerWidth * 0.04));
      const rond = Math.min(44, marge - 6);
      const large = ou(largeur + 2 * AIR, HAUT + 2 * AIR, BORD - AIR);
      setForme(!occupe(large) ? 'large' : !occupe(ou(rond, rond, (marge - rond) / 2)) ? 'rond' : 'cache');
    };
    // Pendant le défilement, dix fois par seconde au plus ; puis une dernière fois, une fois tout posé.
    const suivre = () => {
      clearTimeout(minuterie);
      if (performance.now() - dernier > 100) regarder();
      minuterie = setTimeout(regarder, 160);
    };
    const taille = new ResizeObserver(suivre);
    taille.observe(document.body);
    // Un rail ou les avis glissent aussi : `capture` les entend. Un toucher peut changer ce qui est écrit.
    const apresToucher = () => { clearTimeout(minuterie); minuterie = setTimeout(regarder, 700); };
    addEventListener('scroll', suivre, { passive: true, capture: true });
    addEventListener('resize', suivre);
    addEventListener('click', apresToucher);
    // Un titre qui finit de monter.
    addEventListener('transitionend', suivre);
    return () => { clearTimeout(minuterie); taille.disconnect(); removeEventListener('scroll', suivre, { capture: true }); removeEventListener('resize', suivre); removeEventListener('click', apresToucher); removeEventListener('transitionend', suivre); };
  }, [cote, largeur, pathname]);
  return forme;
}
