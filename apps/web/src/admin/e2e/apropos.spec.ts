import { annuler, capture, expect, ouvrir, test, titre, toastDit, verifierEcran } from './outils';

test('compléter la page À propos, puis annuler', async ({ page }) => {
  await ouvrir(page, '/admin/apropos');
  await titre(page, 'À propos');
  await expect(page.getByText('Complété à 92 %')).toBeVisible();
  await expect(page.getByText('À compléter : les échanges.')).toBeVisible();
  await verifierEcran(page);
  await capture(page, '07-apropos');
  await capture(page, '07-apropos-entier', true);
  await page.getByLabel('Où livrez-vous ?').fill('Thiès et Mbour');
  await page.getByLabel('Échanges et retours').fill('Sous 3 jours, article non porté');
  await page.getByLabel('Quand répondez-vous ?').fill('Tous les jours, de 9 h à 21 h');
  await expect(page.getByText('Tout est rempli.')).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await toastDit(page, 'Votre page À propos est à jour');
  await annuler(page);
  await expect(page.getByText('Complété à 92 %')).toBeVisible();
  await expect(page.getByLabel('Échanges et retours')).toHaveValue('');
  await expect(page.getByLabel('Où livrez-vous ?')).toHaveValue('Partout dans le monde');
});

test('changer puis retirer la photo', async ({ page }) => {
  await ouvrir(page, '/admin/apropos');
  const photo = page.getByRole('img', { name: 'Votre photo' });
  await expect(photo).toHaveAttribute('src', '/photos/gnagna-portrait.jpg');
  await page.getByLabel('Changer la photo').setInputFiles('apps/web/public/photos/duo1.jpg');
  await expect(photo).toHaveAttribute('src', /^blob:/);
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await toastDit(page, 'Votre page À propos est à jour');
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('gc-exemple')!) as { reglages: { apropos: { photo: string } } }).reglages.apropos.photo)).toMatch(/^blob:/);
  await page.getByRole('button', { name: 'Retirer la photo' }).click();
  await expect(photo).toHaveCount(0);
  await expect(page.getByText('Complété à 85 %')).toBeVisible();
});

test('photo choisie puis « Enregistrer » aussitôt : c’est bien la nouvelle photo qui est gardée', async ({ page }) => {
  // Une grande photo sur un téléphone modeste : la réduire prend du temps.
  await page.addInitScript(() => {
    const lire = window.createImageBitmap.bind(window);
    window.createImageBitmap = (async (...a: Parameters<typeof lire>) => { await new Promise((o) => { setTimeout(o, 1500); }); return lire(...a); }) as typeof window.createImageBitmap;
  });
  await ouvrir(page, '/admin/apropos');
  await page.getByLabel('Changer la photo').setInputFiles('apps/web/public/photos/duo1.jpg');
  // Pendant la préparation, rien ne s'enregistre et rien n'annonce le contraire.
  await expect(page.getByRole('button', { name: 'Envoi…' })).toBeVisible({ timeout: 1000 });
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await toastDit(page, 'Votre page À propos est à jour');
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('gc-exemple')!) as { reglages: { apropos: { photo: string } } }).reglages.apropos.photo)).toMatch(/^blob:/);
});

test('hors ligne, la photo se renvoie et les textes restent', async ({ page, context }) => {
  await ouvrir(page, '/admin/apropos');
  await titre(page, 'À propos');
  await page.getByLabel('Votre titre').fill('Miss 2025');
  await context.setOffline(true);
  await page.getByLabel('Changer la photo').setInputFiles('apps/web/public/photos/duo1.jpg');
  await expect(page.getByText('Photo pas envoyée.')).toBeVisible();
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByText('Photo pas envoyée.')).toHaveCount(0);
  await expect(page.getByLabel('Votre titre')).toHaveValue('Miss 2025');
});
