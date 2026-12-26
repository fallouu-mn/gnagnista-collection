import { CATEGORIES_EXEMPLE, produitsExemple, REGLAGES_EXEMPLE } from '@gnagnista/shared/exemples';
import type { VideoAdmin } from '@gnagnista/shared';
import { expect, type Page, test as base } from '@playwright/test';

/** Chaque test échoue si la page signale une erreur. */
export const test = base.extend<{ sansErreur: void; ouverture: boolean }>({
  /** Vrai : le rideau et la proposition de musique apparaissent, comme à une première visite. */
  ouverture: [false, { option: true }],
  sansErreur: [async ({ page, ouverture }, use) => {
    // Le rideau se joue à chaque chargement de l'accueil : retiré dès qu'il est posé, le test ne l'attend pas.
    if (!ouverture) await page.addInitScript(() => {
      new MutationObserver((_, o) => { const r = document.getElementById('rideau'); if (r) { r.remove(); document.body.style.overflow = ''; o.disconnect(); } }).observe(document, { childList: true, subtree: true });
      if (!localStorage.getItem('gc-son')) localStorage.setItem('gc-son', 'non');
    });
    const problemes: string[] = [];
    page.on('pageerror', (e) => problemes.push(e.message));
    // Une image demandée pendant que le test coupe le réseau n'est pas une erreur du site.
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_INTERNET_DISCONNECTED')) problemes.push(m.text()); });
    await use();
    expect(problemes).toEqual([]);
  }, { auto: true }],
});
export { expect };

/** Les pièces d'une bande ou d'une vidéo avancent-elles ? Lues deux fois, à une demi-seconde. */
export const bouge = async (page: Page) => {
  const lire = () => page.evaluate(() => ({
    videos: [...document.querySelectorAll<HTMLVideoElement>('[aria-label="Vidéos des collections"] video')].map((v) => v.currentTime),
    // Où le mot est vraiment posé à l'écran. L'image elle-même est comparée dans ruban.spec.ts.
    bande: document.querySelector('[data-bande] span')?.getBoundingClientRect().left ?? 0,
  }));
  const avant = await lire();
  await page.waitForTimeout(500);
  const apres = await lire();
  return { videos: apres.videos.some((t, i) => t !== avant.videos[i]), bande: apres.bande !== avant.bande };
};
/** Les textes, prix et boutons qu'un bouton flottant recouvre à cet endroit de la page. */
export const recouverts = (page: Page) => page.evaluate(() => {
  const trouves: string[] = [];
  for (const bouton of document.querySelectorAll('[data-flottant]')) {
    const b = bouton.getBoundingClientRect();
    if (getComputedStyle(bouton).visibility === 'hidden' || !b.width) continue;
    const touche = (r: DOMRect) => r.width > 1 && r.right > b.left + 1 && r.left < b.right - 1 && r.bottom > b.top + 1 && r.top < b.bottom - 1;
    const vus = new Set<Element>();
    for (let x = b.left + 2; x < b.right; x += 9) for (let y = b.top + 2; y < b.bottom; y += 7) for (const e of document.elementsFromPoint(x, y)) if (!e.closest('[data-musique], [data-flottant], header')) vus.add(e);
    for (const e of vus) {
      const r = e.getBoundingClientRect();
      if (e.matches('a, button, input') && r.height <= 80 && r.width <= 400) trouves.push(`${bouton.textContent} sur ${e.textContent.trim() || e.getAttribute('aria-label')}`);
      for (const n of e.childNodes) {
        if (n.nodeType !== Node.TEXT_NODE || !n.textContent!.trim()) continue;
        const mots = document.createRange();
        mots.selectNodeContents(n);
        if ([...mots.getClientRects()].some(touche)) trouves.push(`${bouton.textContent} sur « ${n.textContent!.trim()} »`);
      }
    }
  }
  return trouves;
});
export const surTelephone = (page: Page) => page.viewportSize()!.width <= 760;
export const sansDebordement = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
/** Le menu du haut ou la barre du bas, selon la taille. */
export const menu = (page: Page) => page.getByRole('navigation', { name: surTelephone(page) ? 'Navigation' : 'Pages' });

/** Remplit la base d'exemple du navigateur avant l'ouverture du site. `changer` reçoit l'état de départ. */
export async function avecEtat(page: Page, changer: (e: ReturnType<typeof etatDepart>) => void): Promise<void> {
  const etat = etatDepart();
  changer(etat);
  // Une seule fois : un rechargement garde ce que le site a changé.
  await page.addInitScript((texte) => { if (!localStorage.getItem('gc-exemple')) localStorage.setItem('gc-exemple', texte); }, JSON.stringify(etat));
}

/** Une vidéo d'exemple, en ligne : celles de l'ouverture, livrées avec le site. La numéro 1 est la plus récente. */
export const video = (n: number, plus: Partial<ReturnType<typeof etatDepart>['videos'][number]> = {}): ReturnType<typeof etatDepart>['videos'][number] => ({
  id: `video-${n}`, titre: '', affiche: `/photos/p${((n - 1) % 3) + 1}.jpg`, url: `/videos/v${((n - 1) % 3) + 1}.mp4`, duree: 12, prete: true, publiee: true, vues: 0, articles: [], largeur: 720, hauteur: 1280, sonore: true,
  publieeLe: new Date(Date.now() - n * 3_600_000).toISOString(), creeLe: new Date(Date.now() - n * 3_600_000).toISOString(), ...plus,
});

/** Retire toutes les pièces d'un article : il devient « Sold out ». */
export const vider = (e: ReturnType<typeof etatDepart>, id: string) => e.produits.find((p) => p.id === id)!.variantes.forEach((v) => { v.stock = 0; });

function etatDepart() {
  return {
    v: 3, produits: produitsExemple(), categories: structuredClone(CATEGORIES_EXEMPLE), reglages: structuredClone(REGLAGES_EXEMPLE), commandes: [], ventes: [],
    videos: [] as (VideoAdmin & { largeur: number; hauteur: number; sonore: boolean })[], economie: false,
    avis: [] as { id: string; nom: string; message: string; commandeId: null; accord: boolean; publie: boolean }[], alertesLues: [], connectee: null, prochainNumero: 42,
  };
}

export const ouvrirPanier = (page: Page) => page.getByRole('button', { name: surTelephone(page) ? /^Panier/ : /^Ouvrir le panier/ }).click();

/** Le tracé du ruban qui suit la page. */
export const TRACE = 'svg:has(#satin-ruban) > path';
/** Les textes que le ruban touche. Une section à fond plein le cache : seuls comptent les textes posés sur le même fond que lui. */
export const textesTouches = (page: Page) => page.locator(TRACE).evaluate((element) => {
  const trace = element as SVGPathElement;
  const { left, top } = trace.ownerSVGElement!.getBoundingClientRect();
  const marge = parseFloat(trace.getAttribute('stroke-width')!) / 2 + 3;
  const points: [number, number][] = [];
  for (let d = 0; d <= trace.getTotalLength(); d += 2) { const p = trace.getPointAtLength(d); points.push([p.x + left, p.y + top]); }
  const cache = (e: Element | null): boolean => !!e && e !== trace.ownerSVGElement!.parentElement && (getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)' || cache(e.parentElement));
  const touches: string[] = [];
  const textes = document.createTreeWalker(trace.ownerSVGElement!.parentElement!, NodeFilter.SHOW_TEXT);
  let vus = 0;
  while (textes.nextNode()) {
    const n = textes.currentNode;
    if (!n.textContent!.trim() || n.parentElement!.closest('svg, [data-bande], .sr-only') || cache(n.parentElement)) continue;
    vus++;
    const mots = document.createRange();
    mots.selectNodeContents(n);
    if ([...mots.getClientRects()].some((r) => r.width > 1 && points.some(([x, y]) => x > r.left - marge && x < r.right + marge && y > r.top - marge && y < r.bottom + marge))) touches.push(n.textContent!.trim());
  }
  return { vus, touches };
});
