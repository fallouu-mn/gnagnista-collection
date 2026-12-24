import { expect, test } from '@playwright/test';

const PAGES = [
  ['/', 'Gnagnista Collection. Entrez, on vous habille.'],
  ['/boutique', 'Boutique'],
  ['/promos', 'Promos'],
  ['/produit/robe-awa-leopard', 'Robe Awa léopard'],
  ['/a-propos', 'Gnagna Diouf'],
  ['/conditions', 'Conditions et confidentialité'],
  ['/admin', 'Espace vendeuse'],
] as const;

for (const [adresse, titre] of PAGES) {
  test(`ouvre ${adresse}`, async ({ page }) => {
    const problemes: string[] = [];
    page.on('pageerror', (e) => problemes.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') problemes.push(m.text()); });
    await page.goto(adresse);
    await expect(page.getByRole('heading', { level: 1, name: titre, exact: true })).toBeVisible();
    await expect(page).toHaveTitle(/Gnagnista Collection/);
    expect(problemes).toEqual([]);
    // Rien ne dépasse de l'écran.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

test('une adresse inconnue propose de revenir à la boutique', async ({ page }) => {
  await page.goto('/nimporte');
  await page.getByRole('link', { name: 'Revenir à la boutique' }).click();
  await expect(page).toHaveURL('/boutique');
});

test('la boutique ne charge jamais le code de l’admin', async ({ page }) => {
  const admin: string[] = [];
  page.on('request', (r) => { if (/\/src\/(admin|donnees\/admin|donnees\/exemple\/admin)/.test(r.url())) admin.push(r.url()); });
  await page.goto('/boutique');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(admin).toEqual([]);
  await page.goto('/admin/produits');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(admin.length).toBeGreaterThan(0);
});
