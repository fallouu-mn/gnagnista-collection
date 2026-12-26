import { avecEtat, expect, sansDebordement, test } from './outils';

test('la page se lit comme un magazine, et cache ce qui manque', async ({ page }) => {
  await page.goto('/a-propos');
  await expect(page.getByRole('heading', { level: 1, name: 'Gnagna Diouf' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['La mode est ma passion.', 'Élue Miss Grand Bal 2025', 'Son parcours', 'Bon à savoir']);
  await expect(page.getByRole('link', { name: 'Écrire à Gnagna' })).toHaveAttribute('href', 'https://wa.me/221783655983');
  await expect(page.getByText(/^Décembre 2026/)).toBeAttached();
  for (const connu of ['Partout dans le monde', 'Fixé par le livreur, selon l’endroit', 'En moins de 24 h au Sénégal', '24 h sur 24, 7 jours sur 7']) await expect(page.locator('#contenu').getByText(connu)).toBeAttached();
  // Les échanges attendent Gnagna.
  for (const absent of ['Échanges', 'À compléter']) await expect(page.getByText(absent)).toHaveCount(0);
  await expect(page.locator('footer').getByText('Zones livrées : Partout dans le monde')).toBeAttached();
  await sansDebordement(page);
});

test('une information remplie apparaît, une autre photo passe dans l’arche', async ({ page }) => {
  await avecEtat(page, (e) => { Object.assign(e.reglages.apropos, { photo: '/photos/awa1.jpg', zones: 'Thiès et Mbour', titre: '' }); });
  await page.goto('/a-propos');
  await expect(page.getByRole('heading', { level: 1, name: 'Gnagna Diouf' })).toBeVisible();
  await expect(page.getByRole('img', { name: /fondatrice de Gnagnista/ })).toHaveAttribute('src', '/photos/awa1.jpg');
  await expect(page.locator('#contenu').getByText('Thiès et Mbour')).toBeAttached();
  await expect(page.getByRole('heading', { name: /Élue/ })).toHaveCount(0);
  await sansDebordement(page);
});

test('le nom tient dans l’écran et passe derrière la tête', async ({ page }) => {
  await page.goto('/a-propos');
  const titre = page.getByRole('heading', { level: 1 });
  await expect(page.locator('.couverture')).toHaveAttribute('data-dedans', '');
  const largeur = page.viewportSize()!.width;
  for (const mot of await titre.locator('span').all()) {
    const b = (await mot.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(largeur);
  }
  // Les lettres gardent une marge, à toutes les largeurs de téléphone.
  if (largeur < 761) for (const l of [320, 360, 390, 485, 600, 760]) {
    await page.setViewportSize({ width: l, height: 844 });
    const marges = await titre.locator('i').evaluateAll((e) => e.flatMap((x) => { const r = document.createRange(); r.selectNodeContents(x); const b = r.getBoundingClientRect(); return [b.left, document.documentElement.clientWidth - b.right]; }));
    expect(Math.min(...marges), `à ${l} px`).toBeGreaterThan(l * 0.025);
  }
  // La silhouette vient après le nom : elle est dessinée devant.
  expect(await titre.evaluate((h) => h.nextElementSibling?.className)).toBe('couverture-devant');
});
