import { commandeDirecte, expect, test, unique } from './outils';

test('une commande passée pendant que l’admin est ouvert s’annonce en 30 secondes au plus', async ({ page, vendeuse }) => {
  test.setTimeout(75_000);
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  await vendeuse.page.goto('/admin/plus');
  await expect(vendeuse.page.getByRole('heading', { level: 1, name: 'Plus' })).toBeVisible();
  await expect(vendeuse.page.getByRole('link', { name: /^Alertes/ })).toBeVisible();
  const { reference } = await commandeDirecte(page, robe, unique('Fatou'));
  const debut = Date.now();
  // Les autres tests commandent aussi : plusieurs alertes ensemble s'annoncent par leur nombre.
  await expect(vendeuse.page.getByRole('status', { name: 'Messages' })).toContainText(new RegExp(`${reference}|\\d+ nouvelles alertes`), { timeout: 33_000 });
  console.log(`alerte arrivée en ${Math.round((Date.now() - debut) / 1000)} s`);
  await vendeuse.page.goto('/admin/alertes');
  await expect(vendeuse.page.getByRole('main')).toContainText(reference);
});
