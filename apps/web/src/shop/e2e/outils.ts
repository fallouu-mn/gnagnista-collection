import { CATEGORIES_EXEMPLE, produitsExemple, REGLAGES_EXEMPLE } from '@gnagnista/shared/exemples';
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
    bande: Number(document.querySelector('textPath')?.getAttribute('startOffset') ?? 0),
  }));
  const avant = await lire();
  await page.waitForTimeout(500);
  const apres = await lire();
  return { videos: apres.videos.some((t, i) => t !== avant.videos[i]), bande: apres.bande !== avant.bande };
};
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

/** Retire toutes les pièces d'un article : il devient « Sold out ». */
export const vider = (e: ReturnType<typeof etatDepart>, id: string) => e.produits.find((p) => p.id === id)!.variantes.forEach((v) => { v.stock = 0; });

function etatDepart() {
  return {
    v: 3, produits: produitsExemple(), categories: structuredClone(CATEGORIES_EXEMPLE), reglages: structuredClone(REGLAGES_EXEMPLE), commandes: [], ventes: [],
    avis: [] as { id: string; nom: string; message: string; commandeId: null; accord: boolean; publie: boolean }[], alertesLues: [], connectee: null, prochainNumero: 42,
  };
}

export const ouvrirPanier = (page: Page) => page.getByRole('button', { name: surTelephone(page) ? /^Panier/ : /^Ouvrir le panier/ }).click();
