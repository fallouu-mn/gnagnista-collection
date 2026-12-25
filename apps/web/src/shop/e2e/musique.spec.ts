import type { Page } from '@playwright/test';
import { avecEtat, expect, menu, sansDebordement, surTelephone, test } from './outils';

test.use({ ouverture: true });
/** La carte arrive après le rideau : plus de 3 secondes, davantage sur une machine chargée. */
const OUVERTURE = { timeout: 12_000 };

/** Remplace le lecteur : on vérifie quand il joue, pas le son lui-même. */
async function lecteurSuivi(page: Page): Promise<string[]> {
  const demandes: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('/ambiance.mp3')) demandes.push(r.url()); });
  await page.addInitScript(() => {
    const suivi = window as unknown as { son: HTMLAudioElement | null };
    suivi.son = null;
    const Original = window.Audio;
    window.Audio = function (src?: string) { suivi.son = new Original(src); return suivi.son; } as unknown as typeof Audio;
  });
  return demandes;
}
const enLecture = (page: Page) => page.evaluate(() => { const { son } = window as unknown as { son: HTMLAudioElement | null }; return !!son && !son.paused; });
const carte = (page: Page) => page.getByRole('dialog', { name: 'Ambiance musicale' });
const bouton = (page: Page) => page.getByRole('button', { name: 'Musique' });
const choix = (page: Page) => page.evaluate(() => localStorage.getItem('gc-son'));

test('« Écouter » lance la musique, qui continue d’une page à l’autre et se tait page cachée', async ({ page }) => {
  const demandes = await lecteurSuivi(page);
  await page.goto('/boutique');
  await expect(carte(page)).toBeVisible(OUVERTURE);
  // Rien ne se charge avant le toucher.
  expect(demandes).toEqual([]);
  await carte(page).getByRole('button', { name: 'Écouter' }).click();
  await expect(carte(page)).toHaveCount(0);
  await expect(bouton(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(bouton(page)).toBeFocused();
  await expect.poll(() => enLecture(page)).toBe(true);
  expect(demandes.length).toBeGreaterThan(0);
  await menu(page).getByRole('link', { name: 'Promos' }).click();
  await expect(page).toHaveURL('/promos');
  expect(await enLecture(page)).toBe(true);

  const cacher = (cachee: boolean) => page.evaluate((c) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: c });
    document.dispatchEvent(new Event('visibilitychange'));
  }, cachee);
  await cacher(true);
  expect(await enLecture(page)).toBe(false);
  await cacher(false);
  await expect.poll(() => enLecture(page)).toBe(true);

  await bouton(page).click();
  await expect(bouton(page)).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => enLecture(page)).toBe(false);
  expect(await choix(page)).toBe('non');
  // Une réponse suffit : elle n'est plus proposée, et rien ne démarre seul.
  await page.reload();
  await expect(bouton(page)).toBeVisible(OUVERTURE);
  await expect(carte(page)).toHaveCount(0);
  expect(await enLecture(page)).toBe(false);
});

test('« Plus tard » repropose après 12 heures, « Non merci » jamais', async ({ page }) => {
  await page.goto('/boutique');
  await carte(page).getByRole('button', { name: 'Plus tard' }).click(OUVERTURE);
  await expect(carte(page)).toHaveCount(0);
  await page.reload();
  await expect(bouton(page)).toBeVisible(OUVERTURE);
  await expect(carte(page)).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('gc-son', String(Date.now() - 13 * 3_600_000)));
  await page.reload();
  await carte(page).getByRole('button', { name: 'Non merci' }).click(OUVERTURE);
  expect(await choix(page)).toBe('non');
});

test('la carte se range quand on fait défiler, ou avec Échap', async ({ page }) => {
  await page.goto('/boutique');
  await expect(carte(page)).toBeVisible(OUVERTURE);
  await page.mouse.wheel(0, 100);
  await expect(carte(page)).toBeVisible(OUVERTURE);
  await page.mouse.wheel(0, 300);
  await expect(carte(page)).toHaveCount(0);
  await expect(bouton(page)).toBeInViewport();
  await page.evaluate(() => localStorage.removeItem('gc-son'));
  await page.reload();
  await expect(carte(page)).toBeVisible(OUVERTURE);
  await page.keyboard.press('Escape');
  await expect(carte(page)).toHaveCount(0);
});

test('au téléphone, le bouton Musique est dans l’en-tête de chaque page, et la carte s’ouvre dessous', async ({ page }) => {
  test.skip(!surTelephone(page), 'Au téléphone seulement');
  for (const chemin of ['/', '/boutique', '/promos', '/produit/robe-awa-leopard', '/a-propos', '/conditions']) {
    await page.evaluate(() => localStorage.setItem('gc-son', 'non')).catch(() => {});
    await page.goto(chemin);
    await expect(bouton(page)).toBeInViewport(OUVERTURE);
    await expect.poll(async () => { const b = (await bouton(page).boundingBox())!; return [b.x < 20, b.y >= 0 && b.y + b.height <= 56, b.width >= 44 && b.height >= 44]; }).toEqual([true, true, true]);
  }
  await page.evaluate(() => localStorage.removeItem('gc-son'));
  await page.goto('/boutique');
  await expect(carte(page)).toBeVisible(OUVERTURE);
  await page.waitForTimeout(600);
  const c = (await carte(page).boundingBox())!;
  expect(c.y).toBeGreaterThanOrEqual(56);
  expect(c.y).toBeLessThan(80);
  for (const nom of ['Écouter', 'Plus tard', 'Non merci']) {
    const b = (await carte(page).getByRole('button', { name: nom }).boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(c.x + c.width);
  }
  await sansDebordement(page);
});

test('sur une fiche, le bouton Musique ne couvre pas le bouton d’achat', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gc-son', 'non'));
  await page.goto('/produit/robe-awa-leopard');
  await expect(bouton(page)).toBeInViewport();
  await page.getByRole('button', { name: 'M', exact: true }).click();
  await page.waitForTimeout(600);
  const son = (await bouton(page).boundingBox())!;
  const achat = (await page.getByRole('button', { name: 'Ajouter au panier' }).boundingBox())!;
  if (surTelephone(page)) expect(son.y + son.height).toBeLessThanOrEqual(achat.y);
  else expect(son.x + son.width < achat.x || son.y > achat.y + achat.height || son.y + son.height < achat.y).toBe(true);
});

for (const couche of [false, true]) test(`sur tablette, le bouton Musique passe à droite sur une fiche seulement, et ne cache ni prix, ni taille, ni achat${couche ? ', tablette couchée' : ''}`, async ({ page }) => {
  const largeur = couche ? 1180 : page.viewportSize()!.width;
  test.skip(page.viewportSize()!.width > 1000 || surTelephone(page), 'Sur tablette seulement');
  if (couche) await page.setViewportSize({ width: largeur, height: 820 });
  await page.addInitScript(() => localStorage.setItem('gc-son', 'non'));
  // Beaucoup de tailles et de couleurs, et un prix barré : le cas le plus large.
  await avecEtat(page, (e) => {
    const p = e.produits.find((x) => x.slug === 'ensemble-sira-rouge')!;
    p.variantes = ['Rouge', 'Bleu nuit', 'Rose poudré', 'Vert'].flatMap((couleur) => ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'Taille unique'].map((taille) => ({ id: `v-${couleur}-${taille}`, taille, couleur, codeCouleur: '#aa0033', stock: 3 })));
  });
  await page.goto('/boutique');
  await expect(bouton(page)).toBeInViewport();
  expect((await bouton(page).boundingBox())!.x).toBeLessThan(largeur / 2);
  await page.goto('/produit/ensemble-sira-rouge');
  await expect(bouton(page)).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Taille unique' })).toBeAttached();
  await page.waitForTimeout(600);
  const son = (await bouton(page).boundingBox())!;
  expect(son.x).toBeGreaterThan(largeur / 2);
  expect(son.x + son.width).toBeLessThanOrEqual(largeur);
  // La page défile, le bouton non : ce qui reste à sa gauche ne passe jamais dessous.
  const droites = await page.locator('main').evaluate((m) => {
    const bord = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return Math.max(...[...r.getClientRects()].map((b) => b.right)); };
    return [...m.querySelectorAll('.cote-musique')].map((g) => Math.max(...[...g.querySelectorAll('button, span, s, b')].map((e) => (e.tagName === 'BUTTON' ? e.getBoundingClientRect().right : bord(e)))));
  });
  expect(droites).toHaveLength(3);
  for (const droite of droites) expect(droite).toBeLessThanOrEqual(son.x);
  const achat = (await page.getByRole('button', { name: 'Choisissez une taille' }).boundingBox())!;
  expect(son.y + son.height).toBeLessThanOrEqual(achat.y);
  await sansDebordement(page);
});

test('quand la musique ne se charge pas, on le dit et on peut réessayer', async ({ page }) => {
  await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.reject(new Error('panne')); localStorage.setItem('gc-son', 'non'); });
  await page.goto('/boutique');
  await bouton(page).click();
  await expect(page.getByText('La musique ne se lance pas')).toBeVisible();
  await expect(bouton(page)).toHaveAttribute('aria-pressed', 'false');
});

test('l’espace vendeuse reste silencieux', async ({ page }) => {
  await page.goto('/admin');
  await page.waitForTimeout(1000);
  await expect(bouton(page)).toHaveCount(0);
});

test('une musique illisible chez Cloudinary laisse la place au fichier du site, sur le même lecteur', async ({ page }) => {
  await lecteurSuivi(page);
  await page.addInitScript(() => localStorage.setItem('gc-son', 'non'));
  await page.route('**/ambiance.mp3', (r) => r.fulfill({ contentType: 'audio/mpeg', body: 'illisible' }));
  await page.goto('/boutique');
  await bouton(page).click(OUVERTURE);
  await expect.poll(() => page.evaluate(() => { const { son } = window as unknown as { son: HTMLAudioElement }; return [son.getAttribute('src'), son.currentTime > 0]; }), { timeout: 15_000 }).toEqual(['/ambiance.mp3?secours', true]);
  await expect(bouton(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('La musique ne se lance pas')).toHaveCount(0);
});
