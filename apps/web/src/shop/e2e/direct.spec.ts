import type { ProduitAdmin } from '@gnagnista/shared';
import type { Page } from '@playwright/test';
import { avecEtat, bouge, expect, test, video } from './outils';

interface Etat { videos: { url: string }[]; categories: { image: string | null }[]; produits: ProduitAdmin[]; avis: { id: string; nom: string; message: string; commandeId: null; accord: boolean; publie: boolean }[]; reglages: { accueil: { videos: { id: string }[]; phrases: string[] } } }

/** La vendeuse enregistre dans un autre onglet. La page de la cliente redemande alors le numéro, comme elle le fait toutes les 15 secondes. */
async function vendeuseChange(page: Page, changer: (e: Etat) => void): Promise<void> {
  const autre = await page.context().newPage();
  await autre.goto('/photos/awa1.jpg');
  await autre.evaluate((code) => {
    const etat = JSON.parse(localStorage.getItem('gc-exemple')!) as unknown;
    // La fonction du test, passée à l'autre onglet.
    (new Function('e', `(${code})(e)`))(etat);
    localStorage.setItem('gc-exemple', JSON.stringify(etat));
  }, changer.toString());
  // Le moteur de Safari met un instant à passer l'enregistrement d'un onglet à l'autre. Avec le vrai serveur, rien ne passe par là.
  await page.waitForTimeout(500);
  await autre.close();
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
}

test('sur l’accueil, une promo retirée au-dessus ne fait pas sauter la page, et rien ne se rejoue', async ({ page }) => {
  await avecEtat(page, () => {});
  await page.goto('/');
  const promos = page.getByRole('heading', { name: 'En promo' });
  await expect(promos).toBeAttached();
  const reperes = page.locator('.cabine');
  await expect(reperes.first()).toBeAttached();
  // Elle regarde les nouveautés, sous les promos.
  await reperes.nth(1).evaluate((e) => { e.scrollIntoView({ block: 'center', behavior: 'instant' }); });
  await expect(reperes.nth(1)).toHaveAttribute('data-dedans', '');
  await page.waitForTimeout(1500);
  const place = () => reperes.nth(1).evaluate((e) => e.getBoundingClientRect().top);
  const avant = await place();
  await reperes.nth(1).evaluate((e) => { (window as unknown as { garde: Element }).garde = e; });
  await vendeuseChange(page, (e) => { e.produits.forEach((p) => { p.prixPromo = null; }); });
  await expect(promos).toHaveCount(0);
  await page.waitForTimeout(400);
  expect(Math.abs(await place() - avant)).toBeLessThan(2);
  // Le même élément, déjà découvert : son petit rideau ne se referme pas. Le grand non plus.
  expect(await reperes.nth(1).evaluate((e) => e === (window as unknown as { garde: Element }).garde && e.hasAttribute('data-dedans'))).toBe(true);
  await expect(page.locator('#rideau')).toHaveCount(0);
});

test('les vidéos et la musique continuent pendant une mise à jour, et une vidéo retirée ne laisse pas de trou', async ({ page }) => {
  await avecEtat(page, () => {});
  await page.addInitScript(() => {
    const Original = window.Audio;
    window.Audio = function (src?: string) { return ((window as unknown as { son: HTMLAudioElement }).son = new Original(src)); } as unknown as typeof Audio;
  });
  const musique = () => page.evaluate(() => { const { son } = window as unknown as { son?: HTMLAudioElement }; return son && !son.paused ? son.currentTime : -1; });
  await page.goto('/');
  await page.getByRole('button', { name: 'Musique' }).click();
  await expect.poll(musique).toBeGreaterThan(0);
  const videos = page.locator('[aria-label="Vidéos des collections"] video');
  await expect.poll(async () => (await bouge(page)).videos).toBe(true);
  await videos.evaluateAll((l) => { (window as unknown as { garde: Element[] }).garde = l; });
  const temps = () => videos.evaluateAll((l) => l.map((v) => (v as HTMLVideoElement).currentTime));
  const avant = await temps();
  const son = await musique();
  await vendeuseChange(page, (e) => { e.produits[0]!.nom = 'Ensemble Sira corail'; e.reglages.accueil.phrases = ['Bonjour']; });
  await expect(page.getByText('Ensemble Sira corail').first()).toBeAttached();
  expect(await videos.evaluateAll((l) => l.every((v, i) => v === (window as unknown as { garde: Element[] }).garde[i]))).toBe(true);
  expect((await temps()).some((t, i) => t > avant[i]!)).toBe(true);
  expect((await bouge(page)).videos).toBe(true);
  expect(await musique()).toBeGreaterThan(son);
  // La troisième était peut-être à l'écran : on repart de la première.
  await vendeuseChange(page, (e) => { e.reglages.accueil.videos = e.reglages.accueil.videos.slice(0, 1); });
  await expect(videos).toHaveCount(1);
  await expect.poll(async () => (await bouge(page)).videos).toBe(true);
});

test('la recherche en cours de frappe et la taille choisie restent', async ({ page }) => {
  await avecEtat(page, () => {});
  await page.goto('/boutique');
  const champ = page.getByRole('searchbox', { name: 'Chercher un article' });
  await champ.fill('sira');
  await expect(page.locator('main [data-carte]')).toHaveCount(2);
  await champ.pressSequentially(' rou', { delay: 30 });
  await vendeuseChange(page, (e) => { e.produits.find((p) => p.id === 'ex-rouge')!.prix = 26000; });
  await champ.pressSequentially('ge', { delay: 30 });
  await expect(page.locator('main [data-carte]')).toHaveCount(1);
  await expect(page.locator('main [data-carte]')).toContainText('26 000 FCFA');
  await expect(champ).toHaveValue('sira rouge');
  await expect(champ).toBeFocused();

  await page.goto('/produit/ensemble-sira-rouge');
  const taille = page.getByRole('group', { name: 'Taille' });
  await taille.getByRole('button', { name: 'M', exact: true }).click();
  await vendeuseChange(page, (e) => { e.produits.find((p) => p.id === 'ex-rouge')!.variantes.find((v) => v.taille === 'M')!.stock = 1; });
  await expect(page.locator('#reste')).toHaveText(/dernière pièce|Plus que 1|qu’une/i);
  await expect(taille.getByRole('button', { name: 'M', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('une fiche ouverte dont l’article part, puis revient', async ({ page }) => {
  await avecEtat(page, () => {});
  await page.goto('/produit/robe-awa-leopard');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Robe Awa léopard');
  await vendeuseChange(page, (e) => { e.produits.find((p) => p.id === 'ex-awa')!.statut = 'MASQUE'; });
  await expect(page.locator('main')).toContainText('retiré de la boutique');
  await expect(page.getByRole('button', { name: 'Ajouter au panier' })).toHaveCount(0);
  await vendeuseChange(page, (e) => { e.produits.find((p) => p.id === 'ex-awa')!.statut = 'EN_LIGNE'; });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Robe Awa léopard');
});

test('un avis publié ou retiré pendant la lecture laisse celui qu’elle lit, et ne relance pas son temps de lecture', async ({ page }) => {
  await avecEtat(page, (e) => { e.avis = ['Un', 'Deux', 'Trois'].map((nom) => ({ id: nom, nom, message: `Texte d’essai ${nom}`, commandeId: null, accord: true, publie: true })); });
  await page.goto('/');
  const rangee = page.getByRole('group', { name: 'Avis des clientes' });
  await rangee.evaluate((r) => { r.scrollIntoView({ block: 'center', behavior: 'instant' }); });
  await page.mouse.move(2, 90);
  const lu = () => rangee.evaluate((r) => { const c = r.getBoundingClientRect(); return [...r.querySelectorAll('figure')].find((f) => Math.abs(f.getBoundingClientRect().left - c.left) < 2)?.querySelector('b')?.textContent ?? ''; });
  await expect.poll(lu, { timeout: 9000, intervals: [50] }).toBe('Deux');
  const debut = Date.now();
  await page.waitForTimeout(2000);
  // Le dernier publié se pose en premier, comme sur le serveur.
  await vendeuseChange(page, (e) => { e.avis.unshift({ ...e.avis[0]!, id: 'Neuf', nom: 'Neuf' }); });
  await expect(rangee.locator('figure')).toHaveCount(4);
  expect(await lu()).toBe('Deux');
  await vendeuseChange(page, (e) => { e.avis = e.avis.filter((a) => a.id !== 'Un'); });
  await expect(rangee.locator('figure')).toHaveCount(3);
  expect(await lu()).toBe('Deux');
  await expect.poll(lu, { timeout: 9000, intervals: [50] }).toBe('Trois');
  expect(Date.now() - debut).toBeLessThan(8500);
  // L'avis lu est retiré : celui d'à côté prend sa place, sans vide.
  await vendeuseChange(page, (e) => { e.avis = e.avis.filter((a) => a.id !== 'Trois'); });
  await expect.poll(lu).toBe('Deux');
});

test('la photo d’une catégorie arrive, change et part sur l’accueil ouvert, sans laisser celle d’un article', async ({ page }) => {
  await avecEtat(page, () => {});
  await page.goto('/');
  const ligne = page.getByRole('region', { name: 'Catégories' }).getByRole('link', { name: 'Ensembles' });
  await expect(ligne).toBeAttached();
  await expect(ligne.locator('img')).toHaveCount(0);
  await vendeuseChange(page, (e) => { e.categories[0]!.image = '/photos/rouge1.jpg'; });
  await expect(ligne.locator('img')).toHaveAttribute('src', '/photos/rouge1.jpg');
  await vendeuseChange(page, (e) => { e.categories[0]!.image = '/photos/awa1.jpg'; });
  await expect(ligne.locator('img')).toHaveAttribute('src', '/photos/awa1.jpg');
  await vendeuseChange(page, (e) => { e.categories[0]!.image = null; });
  await expect(ligne.locator('img')).toHaveCount(0);
});

test('une vidéo refaite en meilleure qualité pendant qu’on la regarde repart toute seule', async ({ page }) => {
  await avecEtat(page, (e) => { e.videos = [video(1)]; });
  await page.goto('/video/video-1');
  const film = page.getByRole('dialog', { name: 'Nouveautés en vidéo' }).locator('video');
  const joue = () => film.evaluate((v: HTMLVideoElement) => `${v.getAttribute('src')} ${!v.paused && v.currentTime > 0}`);
  await expect.poll(joue).toBe('/videos/v1.mp4 true');
  await vendeuseChange(page, (e) => { e.videos[0]!.url = '/videos/v3.mp4'; });
  await expect.poll(joue).toBe('/videos/v3.mp4 true');
});
