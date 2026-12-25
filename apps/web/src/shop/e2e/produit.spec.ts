import { avecEtat, expect, menu, sansDebordement, test } from './outils';

test('l’adresse ouverte directement montre tout l’article', async ({ page }) => {
  await page.goto('/produit/robe-awa-leopard');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Robe Awa léopard');
  await expect(page).toHaveTitle('Robe Awa léopard | Gnagnista Collection');
  await expect(page.locator('main')).toContainText('15 000 FCFA');
  await expect(page.getByText('Compléter la tenue')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'À voir aussi' })).toBeAttached();
  await page.getByText('Guide des tailles').click();
  await expect(page.getByRole('row', { name: 'M 89-94 cm 95-100 cm' })).toBeVisible();
  await sansDebordement(page);
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page).toHaveURL('/boutique');
});

test('au téléphone, les tailles se voient sans défiler et la photo est entière', async ({ page }) => {
  test.skip(page.viewportSize()!.width > 860, 'Au téléphone et sur tablette seulement');
  // Le cas le plus haut : un nom sur deux lignes, une promo, six couleurs et cinq tailles.
  await avecEtat(page, (e) => {
    const p = e.produits.find((x) => x.slug === 'ensemble-sira-rouge')!;
    p.nom = 'Ensemble Sira rouge à manches longues';
    p.variantes = ['Rouge', 'Bleu nuit', 'Rose poudré', 'Vert', 'Noir', 'Blanc'].flatMap((couleur) => ['S', 'M', 'L', 'XL', 'XXL'].map((taille) => ({ id: `v-${couleur}-${taille}`, taille, couleur, codeCouleur: '#aa0033', stock: 3 })));
  });
  for (const slug of ['ensemble-sira-rouge', 'robe-awa-leopard']) {
    await page.goto(`/produit/${slug}`);
    const achat = page.getByRole('button', { name: 'Choisissez une taille' });
    const tailles = page.getByRole('group', { name: 'Taille' }).getByRole('button');
    await expect(tailles.first()).toBeVisible();
    await expect(page.getByTestId('transition')).toBeEmpty();
    for (const t of await tailles.all()) {
      const b = (await t.boundingBox())!;
      expect(b.y + b.height).toBeLessThanOrEqual((await achat.boundingBox())!.y);
      expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
    }
    // Le cadre a la forme de la photo : ni la tête ni le bas de la tenue ne sont coupés.
    const cadre = (await page.locator('[data-photo-fiche]').boundingBox())!;
    expect(cadre.width / cadre.height).toBeCloseTo(3 / 4, 1);
    expect(cadre.height).toBeGreaterThan(300);
    await sansDebordement(page);
  }
});

test('le stock suit la taille choisie', async ({ page }) => {
  await page.goto('/produit/robe-awa-leopard');
  const reste = page.locator('#reste');
  const taille = page.getByRole('group', { name: 'Taille' });
  await taille.getByRole('button', { name: 'S', exact: true }).click();
  await expect(reste).toHaveText('Dernière pièce');
  await taille.getByRole('button', { name: 'M', exact: true }).click();
  await expect(reste).toHaveText('Plus que 2');
  await taille.getByRole('button', { name: 'L', exact: true }).click();
  await expect(reste).toHaveText('');
});

test('sans taille, on la demande ; épuisée, on propose de prévenir', async ({ page }) => {
  await page.goto('/produit/ensemble-sira-rouge');
  await page.getByRole('button', { name: 'Choisissez une taille' }).click();
  await expect(page.locator('#reste')).toHaveText('Choisissez d’abord votre taille');
  await expect(page.getByRole('group', { name: 'Taille' }).getByRole('button').first()).toBeFocused();
  await page.getByRole('button', { name: 'XL, épuisé' }).click();
  await expect(page.locator('#reste')).toHaveText('Épuisé dans cette taille');
  const lien = page.getByRole('link', { name: 'Me prévenir sur WhatsApp' });
  await expect(lien).toHaveAttribute('href', `https://wa.me/221783655983?text=${encodeURIComponent('Bonjour, pouvez-vous me prévenir quand Ensemble Sira rouge revient en taille XL ?')}`);
  await expect(page.getByRole('button', { name: 'Ajouter au panier' })).toHaveCount(0);
});

test('le bouton d’achat reste visible, au-dessus de la barre', async ({ page }) => {
  await page.goto('/produit/robe-awa-leopard');
  const bouton = page.getByRole('button', { name: 'Choisissez une taille' });
  await expect(bouton).toBeInViewport({ ratio: 1 });
  await page.mouse.wheel(0, 250);
  await expect(bouton).toBeInViewport({ ratio: 1 });
  expect((await bouton.boundingBox())!.height).toBeGreaterThanOrEqual(52);
});

test('du catalogue à la fiche et retour : la photo voyage, rien ne reste', async ({ page }) => {
  await page.goto('/boutique');
  await page.getByRole('link', { name: /Mame jaune/ }).click();
  await expect(page).toHaveURL('/produit/ensemble-mame-jaune');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ensemble Mame jaune');
  await expect(page.getByTestId('transition')).toBeEmpty();
  expect(await page.locator('[data-photo-fiche]').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  // Une seule taille : déjà choisie.
  await expect(page.getByRole('button', { name: 'Taille unique' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page).toHaveURL('/boutique');
  await expect(page.getByTestId('transition')).toBeEmpty();
});

test('d’un article à un autre, le choix repart de zéro', async ({ page }) => {
  await page.goto('/produit/robe-awa-leopard');
  await page.getByRole('button', { name: 'M', exact: true }).click();
  await page.getByRole('link', { name: /Sira marine/ }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ensemble Sira marine');
  await expect(page.locator('main [aria-pressed=true]')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('un article retiré le dit et ramène à la boutique', async ({ page }) => {
  await page.goto('/produit/nimporte');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('n’est plus là');
  await page.getByRole('link', { name: 'Voir les autres articles' }).click();
  await expect(page).toHaveURL('/boutique');
});

test('la photo s’ouvre en grand et zoome, au clavier aussi', async ({ page }) => {
  await page.goto('/produit/robe-awa-leopard');
  const ouvrir = page.getByRole('button', { name: 'Agrandir la photo 1 sur 2' });
  await ouvrir.focus();
  await page.keyboard.press('Enter');
  const grande = page.getByRole('dialog', { name: 'Robe Awa léopard' });
  await grande.getByRole('button', { name: 'Zoomer' }).click();
  await expect(grande.getByRole('button', { name: 'Dézoomer' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(grande).toHaveCount(0);
  await expect(ouvrir).toBeFocused();
});

test('plusieurs couleurs : chacune a ses tailles et son stock', async ({ page }) => {
  await avecEtat(page, (e) => {
    const awa = e.produits.find((p) => p.slug === 'robe-awa-leopard')!;
    awa.variantes.push({ id: 'ex-awa-noir-m', taille: 'M', couleur: 'noir', codeCouleur: '#000000', stock: 1 });
  });
  await page.goto('/produit/robe-awa-leopard');
  await page.getByRole('button', { name: 'M', exact: true }).click();
  await expect(page.locator('#reste')).toHaveText('Plus que 2');
  await page.getByRole('button', { name: 'noir' }).click();
  await expect(page.locator('#reste')).toHaveText('Dernière pièce');
  await expect(page.getByRole('group', { name: 'Taille' }).getByRole('button')).toHaveCount(1);
});

test('partager ouvre le partage du téléphone, sinon copie le nom, le prix et le lien', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: (d: ShareData) => { Object.assign(window, { partage: d }); return Promise.resolve(); } });
  });
  await page.goto('/produit/robe-awa-leopard');
  const partager = page.getByRole('button', { name: 'Partager', exact: true });
  const texte = 'Robe Awa léopard, 15 000 FCFA chez Gnagnista Collection';
  const net = (t: string) => t.replace(/[\u00a0\u202f]/g, ' ');
  await partager.click();
  if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) {
    const envoye = await page.evaluate(() => (window as unknown as { partage: ShareData }).partage);
    expect(envoye.url).toMatch(/\/produit\/robe-awa-leopard$/);
    expect(net(envoye.text!)).toBe(texte);
    // Un partage fermé par la cliente ne dit rien ; un partage qui échoue copie le lien.
    await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: () => Promise.reject(new DOMException('', 'NotAllowedError')) }));
    await partager.click();
  }
  await expect(page.getByRole('status', { name: 'Messages' })).toContainText('Lien copié');
  expect(net(await page.evaluate(() => navigator.clipboard.readText()))).toMatch(new RegExp(`^${texte}\\r?\\nhttp://localhost:\\d+/produit/robe-awa-leopard$`));
});

test('la navigation reste possible pendant que la photo s’agrandit', async ({ page }) => {
  await page.goto('/boutique');
  await page.getByRole('link', { name: /Sira rouge/ }).click({ noWaitAfter: true });
  await menu(page).getByRole('link', { name: 'Promos' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Promos');
  await expect(page.getByTestId('transition')).toBeEmpty();
});
