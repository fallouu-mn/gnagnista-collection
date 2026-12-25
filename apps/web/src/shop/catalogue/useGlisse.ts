import { type RefObject, useLayoutEffect, useRef } from 'react';
import { useReduit } from '../../ui';

const DOUX = { duration: 450, easing: 'cubic-bezier(.22,1,.36,1)' };

/** Quand la liste change, chaque article glisse vers sa nouvelle place, et les nouveaux montent derrière un cache. `cles` : les articles, dans l'ordre. */
export function useGlisse(liste: RefObject<HTMLElement | null>, cles: string): void {
  const reduit = useReduit();
  const places = useRef<Map<string, { x: number; y: number }> | null>(null);
  useLayoutEffect(() => {
    const elements = [...(liste.current?.children ?? [])] as HTMLElement[];
    // Les places se lisent toutes avant de bouger quoi que ce soit : la page n'est mise en place qu'une fois.
    const apres = new Map(elements.map((e) => [e.dataset.cle!, { x: e.offsetLeft, y: e.offsetTop }]));
    const avant = places.current;
    places.current = elements.length ? apres : null;
    if (!avant || reduit) return;
    for (const e of elements) {
      const [de, a] = [avant.get(e.dataset.cle!), apres.get(e.dataset.cle!)!];
      if (!de) e.animate([{ transform: 'translateY(60px)', clipPath: 'inset(100% 0 0)' }, { transform: 'none', clipPath: 'inset(0)' }], DOUX);
      else if (de.x !== a.x || de.y !== a.y) e.animate([{ transform: `translate(${de.x - a.x}px, ${de.y - a.y}px)` }, { transform: 'none' }], DOUX);
    }
  }, [liste, cles, reduit]);
}
