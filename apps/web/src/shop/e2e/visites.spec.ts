import { expect, test } from './outils';

test('le pied de page explique ce qui est compté et permet de refuser', async ({ page }) => {
  await page.goto('/boutique');
  const pied = page.locator('footer').last();
  await expect(pied.getByText('La boutique compte les visites, sans votre nom ni votre position.')).toBeVisible();
  await pied.getByRole('button', { name: 'Refuser le suivi' }).click();
  await expect(pied.getByText('Vos visites ne sont pas comptées.')).toBeVisible();
  await page.reload();
  await expect(pied.getByRole('button', { name: 'Accepter le suivi' })).toBeVisible();
  expect(await page.evaluate(() => [localStorage.getItem('gc-suivi'), localStorage.getItem('gc-visiteuse')])).toEqual(['non', null]);
  await pied.getByRole('button', { name: 'Accepter le suivi' }).click();
  await expect(pied.getByRole('button', { name: 'Refuser le suivi' })).toBeVisible();
});
