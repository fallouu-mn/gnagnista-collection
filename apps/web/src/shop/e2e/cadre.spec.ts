import { avecEtat, expect, menu, sansDebordement, surTelephone, test } from './outils';

test('le menu suit la page et mène partout', async ({ page }) => {
  await page.goto('/');
  for (const [nom, adresse] of [['Boutique', '/boutique'], ['Promos', '/promos'], ['Accueil', '/']] as const) {
    await menu(page).getByRole('link', { name: nom }).click();
    await expect(page).toHaveURL(adresse);
    await expect(menu(page).getByRole('link', { name: nom })).toHaveAttribute('aria-current', 'page');
    await sansDebordement(page);
  }
});

test('naviguer très vite et revenir ne laisse aucune transition bloquée', async ({ page }) => {
  await page.goto('/boutique');
  for (const nom of ['Promos', 'Accueil', 'Boutique', 'Promos']) await menu(page).getByRole('link', { name: nom }).click({ noWaitAfter: true });
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Boutique' })).toBeVisible();
  // Il ne reste ni copie de l'ancienne page, ni bande de couleur, ni décalage.
  await expect(page.getByTestId('transition')).toBeEmpty();
  expect(await page.locator('#contenu').evaluate((e) => getComputedStyle(e.parentElement!).transform)).toBe('none');
});

test('revenir en arrière rend la même hauteur de page', async ({ page }) => {
  await page.goto('/boutique');
  await page.evaluate(() => scrollTo(0, 200));
  await expect(page.getByRole('button', { name: 'Ensembles' })).toBeVisible();
  await expect(page.locator('#contenu [data-carte]').first()).toBeVisible();
  await page.waitForTimeout(100);
  // Ce qui arrive après coup ne pousse pas la page.
  expect(Math.abs(await page.evaluate(() => scrollY) - 200)).toBeLessThanOrEqual(2);
  const avant = await page.evaluate(() => scrollY);
  expect(avant).toBeGreaterThan(0);
  await menu(page).getByRole('link', { name: 'Promos' }).click();
  await expect(page).toHaveURL('/promos');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.goBack();
  // Au pixel près : un écran de téléphone arrondit.
  await expect.poll(() => page.evaluate((y) => Math.abs(scrollY - y), avant)).toBeLessThanOrEqual(2);
});

test('l’icône de compte mène à l’espace vendeuse et montre la connexion', async ({ page }) => {
  await page.goto('/');
  const compte = page.getByRole('banner').getByRole('link', { name: /Espace vendeuse/ });
  await expect(page.getByTestId('point-vendeuse')).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('gc-vendeuse', '1'));
  await page.reload();
  await expect(page.getByTestId('point-vendeuse')).toBeVisible();
  await compte.click();
  await expect(page).toHaveURL('/admin');
});

test('le pied de page donne les réseaux et la signature', async ({ page }) => {
  await page.goto('/');
  const pied = page.locator('footer');
  await expect(pied.getByRole('link', { name: '+221 78 365 59 83' })).toHaveAttribute('href', 'https://wa.me/221783655983');
  await expect(pied.getByRole('link', { name: 'TikTok' })).toHaveAttribute('href', 'https://www.tiktok.com/@missgrandbal2025');
  await expect(pied.getByRole('link', { name: 'Snapchat' })).toBeVisible();
  await expect(pied.getByRole('link', { name: 'Fallou Mbacké Ndiaye' })).toHaveAttribute('href', 'https://falloumn.netlify.app');
});

test('le pied de page montre les deux logos de paiement, et le bouton Musique ne cache jamais la signature', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gc-son', 'non'));
  await page.goto('/conditions');
  const pied = page.locator('footer');
  for (const [nom, fichier] of [['Wave', 'pay-wave'], ['Orange Money', 'pay-om']] as const) {
    await expect(pied.getByText(nom, { exact: true })).toBeVisible();
    const logo = pied.locator(`img[src="/paiement/${fichier}.webp"]`);
    await logo.scrollIntoViewIfNeeded();
    await expect.poll(() => logo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(288);
  }
  const musique = page.getByRole('button', { name: 'Musique', exact: true });
  await expect(musique).toBeInViewport();
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await page.waitForTimeout(600);
  const son = (await musique.boundingBox())!;
  const signature = (await pied.getByText('Fait avec').boundingBox())!;
  expect(signature.y + signature.height <= son.y || signature.y >= son.y + son.height || signature.x >= son.x + son.width).toBe(true);
  await sansDebordement(page);
});

test('les zones livrées et les échanges apparaissent une fois remplis', async ({ page }) => {
  await avecEtat(page, (e) => { Object.assign(e.reglages.apropos, { zones: 'Thiès et Mbour', echanges: 'Sous 3 jours' }); });
  await page.goto('/boutique');
  const pied = page.locator('footer');
  await expect(pied.getByText('Zones livrées : Thiès et Mbour')).toBeVisible();
  await expect(pied.getByText('Échanges : Sous 3 jours')).toBeVisible();
});

test('au clavier : lien d’évitement, puis le contenu reprend le focus après un changement de page', async ({ page }) => {
  // Le code de la boutique attend : même avant lui, le premier appui sur Tab n'est pas perdu.
  let laisser = () => {};
  const attente = new Promise<void>((ok) => { laisser = ok; });
  await page.route('**/assets/index-*.js', async (r) => { await attente; await r.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  const lien = page.getByRole('link', { name: 'Aller au contenu' });
  await lien.waitFor({ state: 'attached' });
  await page.keyboard.press('Tab');
  await expect(lien).toBeFocused();
  laisser();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(lien).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#contenu')).toBeFocused();
  await menu(page).getByRole('link', { name: 'Boutique' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/boutique');
  await expect.poll(() => page.evaluate(() => document.activeElement !== document.body && document.activeElement!.contains(document.getElementById('contenu')))).toBe(true);
});

test('page introuvable : un dessin, une phrase et un bouton pour continuer', async ({ page }) => {
  await page.goto('/nulle-part');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
  await expect(page.locator('main .dessin')).toBeVisible();
  await sansDebordement(page);
  await page.getByRole('link', { name: 'Revenir à la boutique' }).click();
  await expect(page).toHaveURL('/boutique');
});

test('le panier touché avant l’arrivée de son code s’ouvre dès qu’il est là', async ({ page }) => {
  await page.route('**/assets/Panier-*.js', async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
  await page.goto('/');
  await page.getByRole('button', { name: surTelephone(page) ? 'Panier' : 'Ouvrir le panier' }).click();
  await expect(page.getByRole('dialog', { name: 'Votre panier' })).toBeVisible();
});

test('le panier s’ouvre depuis le bouton visible', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: surTelephone(page) ? 'Panier' : 'Ouvrir le panier' }).click();
  await page.getByRole('dialog', { name: 'Votre panier' }).getByRole('link', { name: 'Voir la collection' }).click();
  await expect(page).toHaveURL('/boutique');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('avec les animations réduites, on change de page sans grand mouvement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await menu(page).getByRole('link', { name: 'Boutique' }).click();
  await expect(page.getByTestId('transition')).toBeEmpty();
  await expect(page.getByRole('heading', { level: 1, name: 'Boutique' })).toBeInViewport();
});

test('un second lien ouvert dans le même onglet commence en haut, et un rechargement garde sa place', async ({ page }) => {
  const position = () => page.evaluate(() => Math.round(scrollY));
  await page.goto('/boutique');
  await expect(page.locator('main a[href^="/produit/"]').first()).toBeVisible();
  await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
  await expect.poll(position).toBe(300);
  await page.goto('/conditions');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(500);
  expect(await position()).toBe(0);
  await page.evaluate(() => scrollTo({ top: 400, behavior: 'instant' }));
  await expect.poll(position).toBe(400);
  await page.reload();
  // Quand la police du titre arrive, il perd 2 px : le navigateur suit le texte que la cliente lit.
  await expect.poll(async () => Math.abs(await position() - 400)).toBeLessThanOrEqual(4);
});
