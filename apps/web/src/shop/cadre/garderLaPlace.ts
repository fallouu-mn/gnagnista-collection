const REPERES = 'main li, main section, main h1, main h2, main p, main figure';

/**
 * Garde sous les yeux ce que la cliente regarde, quand la page change au-dessus.
 * Les anciens Safari ne savent pas le faire (`overflow-anchor`), et Chrome l'oublie parfois : on le fait pour tous, de la même façon.
 * À appeler avant de relire les données. Rend de quoi arrêter.
 */
export function garderLaPlace(): () => void {
  if (scrollY === 0) return () => {};
  // Compté depuis le haut de la page : le doigt de la cliente ne compte pas.
  const hauteur = (e: Element) => e.getBoundingClientRect().top + scrollY;
  const reperes = [...document.querySelectorAll(REPERES)].filter((e) => {
    const r = e.getBoundingClientRect();
    return r.height > 0 && r.top >= 0 && r.top < innerHeight;
  }).map((element) => ({ element, avant: hauteur(element) }));
  const racine = document.documentElement;
  racine.style.setProperty('overflow-anchor', 'none');
  /** Où en était la page au dernier dessin : seule la cliente l'a bougée jusque-là. */
  let y = scrollY;
  let image = requestAnimationFrame(function suivre() { y = scrollY; image = requestAnimationFrame(suivre); });
  const corriger = () => {
    // Le premier encore là : l'article regardé a pu partir.
    const ecart = reperes.filter((r) => r.element.isConnected).map((r) => hauteur(r.element) - r.avant)[0] ?? 0;
    // Safari récent corrige parfois lui-même, malgré « none » : le refaire enverrait la cliente ailleurs.
    const dejaFait = Math.abs(scrollY - y - ecart) < 2;
    if (Math.abs(ecart) >= 1 && !dejaFait) scrollBy({ top: ecart, behavior: 'instant' });
    y = scrollY;
    for (const r of reperes) if (r.element.isConnected) r.avant = hauteur(r.element);
  };
  // Dès que React a posé les nouvelles données, avant le dessin : aucune image ne montre le saut. Puis si une photo change de taille.
  const pose = new MutationObserver(corriger);
  pose.observe(document.body, { childList: true, subtree: true });
  const taille = new ResizeObserver(corriger);
  taille.observe(document.body);
  // Le dernier dessin suit les données d'un instant.
  return () => { setTimeout(() => { cancelAnimationFrame(image); pose.disconnect(); taille.disconnect(); racine.style.removeProperty('overflow-anchor'); }, 300); };
}

const GESTES = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
/** Le temps que toutes les sections arrivent, même sur un réseau lent. */
const TENUE = 5000;

/**
 * Retour sur l'accueil. Ses sections et ses photos se reposent une par une : trop courte au début, la page ne peut pas rendre toute la place, et Safari récent la fait glisser.
 * On remet la cliente où elle était jusqu'à ce que tout soit là. Son premier geste arrête tout. Rend de quoi arrêter.
 */
export function tenirLaPlace(place: number): () => void {
  const racine = document.documentElement;
  const remettre = () => { if (Math.abs(scrollY - place) > 1) scrollTo({ top: place, behavior: 'instant' }); };
  racine.style.setProperty('overflow-anchor', 'none');
  const taille = new ResizeObserver(remettre);
  taille.observe(document.body);
  const arreter = () => {
    taille.disconnect();
    clearTimeout(fin);
    racine.style.removeProperty('overflow-anchor');
    for (const g of GESTES) removeEventListener(g, arreter, true);
  };
  const fin = setTimeout(arreter, TENUE);
  for (const g of GESTES) addEventListener(g, arreter, { capture: true, passive: true });
  return arreter;
}
