import { avecEtat, expect, sansDebordement, test } from './outils';

test('la page se lit comme un magazine, et cache ce qui manque', async ({ page }) => {
  await page.goto('/a-propos');
  await expect(page.getByRole('heading', { level: 1, name: 'Gnagna Diouf' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['La mode est ma passion.', 'Élue Miss Grand Bal 2025', 'Son parcours', 'Bon à savoir']);
  await expect(page.getByRole('link', { name: 'Écrire à Gnagna' })).toHaveAttribute('href', 'https://wa.me/221783655983');
  await expect(page.getByText(/^Décembre 2026/)).toBeAttached();
  // Zones, échanges et horaires attendent Gnagna.
  for (const absent of ['Zones livrées', 'Échanges', 'On vous répond', 'À compléter']) await expect(page.getByText(absent)).toHaveCount(0);
  await expect(page.locator('footer').getByText(/Zones livrées|Échanges/)).toHaveCount(0);
  await sansDebordement(page);
});

test('une information remplie apparaît, une autre photo passe dans l’arche', async ({ page }) => {
  await avecEtat(page, (e) => { Object.assign(e.reglages.apropos, { photo: '/photos/awa1.jpg', zones: 'Dakar et banlieue', titre: '' }); });
  await page.goto('/a-propos');
  await expect(page.getByRole('heading', { level: 1, name: 'Gnagna Diouf' })).toBeVisible();
  await expect(page.getByRole('img', { name: /fondatrice de Gnagnista/ })).toHaveAttribute('src', '/photos/awa1.jpg');
  await expect(page.locator('#contenu').getByText('Dakar et banlieue')).toBeAttached();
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
  // La silhouette vient après le nom : elle est dessinée devant.
  expect(await titre.evaluate((h) => h.nextElementSibling?.className)).toBe('couverture-devant');
});
