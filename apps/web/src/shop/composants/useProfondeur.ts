import { useReducedMotion } from 'motion/react';
import { useEffect } from 'react';

/** Les images `data-profondeur` bougent un peu moins vite que la page. `page` change quand on change de page. */
export function useProfondeur(page: string): void {
  const reduit = useReducedMotion();
  useEffect(() => {
    if (reduit) return;
    let image = 0;
    const placer = () => {
      image = 0;
      document.querySelectorAll<HTMLElement>('main [data-profondeur]').forEach((e) => {
        const cadre = e.parentElement!.getBoundingClientRect();
        if (cadre.bottom < 0 || cadre.top > innerHeight) return;
        e.style.translate = `0 ${((cadre.top + cadre.height / 2 - innerHeight / 2) * -Number(e.dataset.profondeur)).toFixed(1)}px`;
      });
    };
    const bouge = () => { image ||= requestAnimationFrame(placer); };
    bouge();
    addEventListener('scroll', bouge, { passive: true });
    return () => { removeEventListener('scroll', bouge); cancelAnimationFrame(image); };
  }, [reduit, page]);
}
