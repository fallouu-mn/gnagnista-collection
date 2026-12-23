import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/ui');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('le tiroir bloque la page, se ferme avec Échap et rend le focus', async ({ page }) => {
  const bouton = page.getByRole('button', { name: 'Ouvrir le tiroir' });
  await bouton.focus();
  await page.keyboard.press('Enter');
  const tiroir = page.getByRole('dialog', { name: 'Votre panier' });
  await expect(tiroir).toBeFocused();
  await expect(page.locator('#racine')).toHaveAttribute('inert', '');
  await page.keyboard.press('Tab');
  await expect(tiroir.getByRole('button', { name: 'Fermer' })).toBeFocused();
  // Le tour complet au clavier n'atteint jamais la page derrière.
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.getElementById('racine')!.contains(document.activeElement))).toBe(false);
  }
  await page.keyboard.press('Escape');
  await expect(tiroir).toBeHidden();
  await expect(bouton).toBeFocused();
  await expect(page.locator('#racine')).not.toHaveAttribute('inert');
});

test('la feuille se ferme en touchant à côté', async ({ page }) => {
  await page.getByRole('button', { name: 'Ouvrir la feuille' }).click();
  const feuille = page.getByRole('dialog', { name: 'Votre taille' });
  await expect(feuille).toBeInViewport({ ratio: 1 });
  await page.mouse.click(10, 10);
  await expect(feuille).toBeHidden();
});

test('le toast se met à jour sur place et passe au-dessus du panneau', async ({ page }) => {
  const toast = page.getByRole('status', { name: 'Messages' });
  const ajouter = page.getByRole('button', { name: 'Toast d’ajout' });
  await ajouter.click();
  await expect(toast).toContainText('quantité : 1');
  await page.getByRole('button', { name: 'Ajouter un' }).click();
  await ajouter.click();
  await expect(toast).toContainText('quantité : 2');
  await expect(toast.locator('p')).toHaveCount(1);
  await toast.getByRole('button', { name: 'Voir le panier' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Retirer' }).click();
  await toast.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByRole('group', { name: 'Robe Awa, taille M' }).locator('output')).toHaveText('3');
});

test('le toast part seul après 4 secondes, une erreur reste', async ({ page }) => {
  const toast = page.getByRole('status', { name: 'Messages' });
  await page.getByRole('button', { name: 'Toast d’ajout' }).click();
  await page.mouse.move(0, 0);
  await expect(toast.locator('p')).toBeVisible();
  await expect(toast.locator('p')).toHaveCount(0, { timeout: 6000 });
  await page.getByRole('button', { name: 'Toast d’erreur' }).click();
  await page.waitForTimeout(4800);
  await expect(toast).toContainText('Pas de connexion');
  await toast.getByRole('button', { name: 'Fermer le message' }).click();
  await expect(toast.locator('p')).toHaveCount(0);
});

test('le champ vide est signalé sous le champ', async ({ page }) => {
  await page.getByRole('button', { name: 'Continuer' }).click();
  const prenom = page.getByLabel('Prénom');
  await expect(prenom).toHaveAttribute('aria-invalid', 'true');
  await expect(prenom).toHaveAccessibleDescription('Écrivez votre prénom.');
  await prenom.fill('Fatou');
  await prenom.press('Enter');
  await expect(prenom).not.toHaveAttribute('aria-invalid');
});

test('le compteur s’arrête aux limites sans perdre le focus', async ({ page }) => {
  const plus = page.getByRole('button', { name: 'Ajouter un' });
  await plus.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Enter');
  await expect(page.getByRole('group', { name: 'Robe Awa, taille M' }).locator('output')).toHaveText('3');
  await expect(plus).toBeFocused();
  await expect(plus).toHaveAttribute('aria-disabled', 'true');
});

test('la puce choisie est annoncée', async ({ page }) => {
  await page.getByRole('button', { name: 'Robes' }).click();
  await expect(page.getByRole('button', { name: 'Robes' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Tout', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('les zones à toucher font 44 px, le bouton principal 52 px', async ({ page }) => {
  // Le menu de Vite n'existe pas en test : tous les boutons de la page viennent de src/ui.
  for (const b of await page.locator('#racine button').all()) {
    expect((await b.boundingBox())!.height, await b.textContent() ?? '').toBeGreaterThanOrEqual(44);
  }
  expect((await page.getByRole('button', { name: 'Principal' }).boundingBox())!.height).toBeGreaterThanOrEqual(52);
});

test('avec les animations réduites, tout reste utilisable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.getByRole('button', { name: 'Ouvrir le tiroir' }).click();
  const tiroir = page.getByRole('dialog', { name: 'Votre panier' });
  await expect(tiroir).toHaveCSS('opacity', '1');
  expect(await tiroir.evaluate((e) => getComputedStyle(e).transform)).toBe('none');
  await tiroir.getByRole('button', { name: 'Retirer' }).click();
  await expect(page.getByRole('status', { name: 'Messages' })).toContainText('Robe Awa retirée');
});
