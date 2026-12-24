import { avecEtat, expect, sansDebordement, test } from './outils';

const decalage = 'svg:has(#satin-ruban) > path';

test('le ruban se dessine en défilant et finit en nœud', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Un exemple de message')).toBeAttached();
  const reste = () => page.locator(decalage).evaluate((p) => parseFloat((p as SVGPathElement).style.strokeDashoffset) / parseFloat((p as SVGPathElement).style.strokeDasharray));
  await expect.poll(reste).toBe(1);
  await page.getByText('Vient d’arriver').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 700);
  await expect.poll(reste).toBeLessThan(0.98);
  expect(await reste()).toBeGreaterThan(0.1);
  await page.getByText('Un exemple de message').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 500);
  await expect(page.locator('[data-noue]')).toHaveCount(1);
  await expect.poll(() => page.locator('.noeud').evaluate((n) => n.getBoundingClientRect().width)).toBeGreaterThan(100);
  await sansDebordement(page);
});

test('le ruban défilant dit l’essentiel, et s’adapte aux réglages', async ({ page }) => {
  await avecEtat(page, (e) => { e.reglages.apropos.retrait = ''; e.reglages.apropos.delai = ''; });
  await page.goto('/');
  await expect(page.getByRole('img', { name: 'Gnagnista Collection. Wave et Orange Money. Commande sur WhatsApp.' })).toBeVisible();
});

test('animations réduites : le ruban est entier et ne bouge pas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('[data-noue]')).toHaveCount(1);
  const texte = page.locator('textPath');
  expect(await texte.getAttribute('startOffset')).toBeNull();
});
