import type { AvisAdmin, CommandeAdmin, VideoAdmin } from '@gnagnista/shared';
import { CATEGORIES_EXEMPLE, produitsExemple, REGLAGES_EXEMPLE } from '@gnagnista/shared/exemples';
import { expect, type Page, test as base } from '@playwright/test';

/** Chaque test échoue si la page signale une erreur. */
export const test = base.extend<{ sansErreur: void }>({
  sansErreur: [async ({ page }, use) => {
    const problemes: string[] = [];
    page.on('pageerror', (e) => problemes.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_INTERNET_DISCONNECTED')) problemes.push(m.text()); });
    await use();
    expect(problemes).toEqual([]);
  }, { auto: true }],
});
export { expect };

interface VenteGardee { id: string; produitId: string; varianteId: string; nom: string; taille: string; couleur: string; promo: boolean; prixUnitaire: number; creeLe: string }
type CommandeGardee = CommandeAdmin & { jeton: string; retire: Record<string, number>; confirmeeLe?: string | null };

/** Une commande d'exemple pour l'ensemble rouge en M, à 20 000 FCFA. */
export function commande(plus: Partial<CommandeGardee> = {}): CommandeGardee {
  const reference = plus.reference ?? 'GNA-0050';
  return {
    id: `cmd-${reference}`, reference, prenom: 'Fatou', telephone: '+221771234567', mode: 'LIVRAISON', quartier: 'Mermoz', paiement: null, statut: 'NOUVELLE', envoiConfirme: true, total: 20000, creeLe: new Date().toISOString(),
    lignes: [{ id: `${reference}-0`, varianteId: 'ex-rouge-m', nom: 'Ensemble Sira rouge', taille: 'M', couleur: 'rouge', promo: true, prixUnitaire: 20000, quantite: 1, photo: '/photos/rouge1.jpg' }],
    jeton: 'exemple', retire: {}, ...plus,
  };
}

const depart = () => ({
  v: 3, produits: produitsExemple(), categories: structuredClone(CATEGORIES_EXEMPLE), reglages: structuredClone(REGLAGES_EXEMPLE), commandes: [] as CommandeGardee[], ventes: [] as VenteGardee[],
  avis: [] as AvisAdmin[], videos: [] as (VideoAdmin & { largeur: number; hauteur: number; sonore: boolean })[], alertesLues: [] as string[], connectee: 'gnagna@exemple.test' as string | null, prochainNumero: 60,
});

/** Une vidéo d'exemple, en ligne : celle de l'accueil livrée avec le site. */
export const video = (n: number, plus: Partial<ReturnType<typeof depart>['videos'][number]> = {}): ReturnType<typeof depart>['videos'][number] => ({
  id: `video-${n}`, titre: '', affiche: `/photos/p${(n % 3) + 1}.jpg`, url: `/videos/v${(n % 3) + 1}.mp4`, duree: 12, prete: true, publiee: true, vues: 0, articles: [], largeur: 720, hauteur: 1280, sonore: true,
  publieeLe: new Date(Date.now() - n * 3_600_000).toISOString(), creeLe: new Date(Date.now() - n * 3_600_000).toISOString(), ...plus,
});

/** Ouvre une adresse avec une base d'exemple, vendeuse déjà connectée. `changer` reçoit l'état de départ. */
export async function ouvrir(page: Page, adresse: string, changer: (e: ReturnType<typeof depart>) => void = () => {}): Promise<void> {
  const etat = depart();
  changer(etat);
  // Une seule fois : un rechargement garde ce que l'admin a changé.
  await page.addInitScript((texte) => { if (!localStorage.getItem('gc-exemple')) localStorage.setItem('gc-exemple', texte); }, JSON.stringify(etat));
  await page.goto(adresse);
}

export const titre = (page: Page, nom: string | RegExp) => expect(page.getByRole('heading', { level: 1, name: nom })).toBeVisible();
export const toastDit = (page: Page, texte: string | RegExp) => expect(page.getByRole('status', { name: 'Messages' })).toContainText(texte);
export async function annuler(page: Page): Promise<void> {
  const bouton = page.getByRole('status', { name: 'Messages' }).getByRole('button', { name: 'Annuler' });
  // Le toast d'avant met un instant à partir.
  await expect(bouton).toHaveCount(1);
  await bouton.click();
}

/** Rien ne dépasse, et tout ce qui se touche fait au moins 44 px de haut. */
export async function verifierEcran(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const petits = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('main button, main a, main select, main input:not([type=checkbox]):not([type=file]), header a, header button, nav a')]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.height > 1 && (r.height < 43.5 || r.width < 43.5); })
    .map((e) => `${e.tagName} « ${e.getAttribute('aria-label') ?? e.textContent} » ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
  expect(petits).toEqual([]);
}

/** Une image de l'écran, seulement avec CAPTURES=1. */
export async function capture(page: Page, nom: string, entiere = false): Promise<void> {
  if (!process.env.CAPTURES) return;
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].filter((i) => i.loading !== 'lazy').map((i) => i.decode().catch(() => {}))]));
  await page.waitForTimeout(350);
  await page.screenshot({ path: `captures/admin/${nom}-${page.viewportSize()!.width}.png`, fullPage: entiere });
}
