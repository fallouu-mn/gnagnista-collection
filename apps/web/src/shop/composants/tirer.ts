/** À mettre en `ref` d'une rangée qui défile : à la souris, on la tire comme avec le doigt. */
export function tirer(rangee: HTMLElement | null) {
  if (!rangee) return;
  const fin = new AbortController();
  const { signal } = fin;
  let depart: { x: number; gauche: number } | null = null;
  let tiree = false;

  rangee.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    depart = { x: e.clientX, gauche: rangee.scrollLeft };
    tiree = false;
  }, { signal });
  addEventListener('pointermove', (e) => {
    if (!depart || (!tiree && Math.abs(e.clientX - depart.x) < 6)) return;
    tiree = true;
    rangee.style.scrollSnapType = 'none';
    rangee.scrollLeft = depart.gauche - (e.clientX - depart.x);
  }, { signal });
  addEventListener('pointerup', () => {
    if (!depart) return;
    depart = null;
    if (!tiree) return;
    // Glisse jusqu'à l'élément le plus proche, puis rend la main au navigateur.
    const marge = parseFloat(getComputedStyle(rangee).paddingLeft);
    const places = [...rangee.children].map((c) => (c as HTMLElement).offsetLeft - marge);
    const max = rangee.scrollWidth - rangee.clientWidth;
    const proche = places.reduce((a, b) => (Math.abs(b - rangee.scrollLeft) < Math.abs(a - rangee.scrollLeft) ? b : a), 0);
    const rendre = () => { if (!depart) rangee.style.scrollSnapType = ''; };
    if (Math.abs(Math.min(proche, max) - rangee.scrollLeft) < 1) { rendre(); return; }
    rangee.addEventListener('scrollend', rendre, { once: true, signal });
    rangee.scrollTo({ left: proche, behavior: 'smooth' });
  }, { signal });
  // Lâcher la souris sur un article ne l'ouvre pas.
  rangee.addEventListener('click', (e) => { if (tiree) { e.preventDefault(); e.stopPropagation(); tiree = false; } }, { capture: true, signal });
  rangee.addEventListener('dragstart', (e) => e.preventDefault(), { signal });
  return () => fin.abort();
}
