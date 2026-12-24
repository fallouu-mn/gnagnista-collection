import { annuler, capture, expect, ouvrir, test, titre, toastDit, verifierEcran } from './outils';

test('le numéro de paiement redemande le mot de passe', async ({ page }) => {
  await ouvrir(page, '/admin/reglages');
  await titre(page, 'Réglages');
  await expect(page.getByText('En attente du compte marchand')).toBeVisible();
  await verifierEcran(page);
  await capture(page, '09-reglages', true);
  await page.getByLabel('Numéro Wave et Orange Money').fill('77 123 45 67');
  await expect(page.getByText('+221 77 123 45 67')).toBeVisible();
  await page.getByLabel('Lien Wave Business').fill('https://pay.wave.com.arnaque.sn/m/x');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Le lien Wave doit commencer par https://pay.wave.com/m/')).toBeVisible();
  await page.getByLabel('Lien Wave Business').fill('https://pay.wave.com/m/M_exemple');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  const panneau = page.getByRole('dialog', { name: 'C’est bien vous ?' });
  await capture(page, '09-mot-de-passe');
  await panneau.getByRole('button', { name: 'Confirmer' }).click();
  await expect(panneau.getByText('Écrivez votre mot de passe.')).toBeVisible();
  await panneau.getByLabel('Mot de passe', { exact: true }).fill('faux');
  await panneau.getByRole('button', { name: 'Confirmer' }).click();
  await expect(panneau.getByText('Mot de passe incorrect.')).toBeVisible();
  await panneau.getByLabel('Mot de passe', { exact: true }).fill('exemple');
  await panneau.getByRole('button', { name: 'Confirmer' }).click();
  await toastDit(page, 'Réglages enregistrés');
  await expect(panneau).toHaveCount(0);
  await expect(page.getByText('Lien actif')).toBeVisible();
  await annuler(page);
  await expect(page.getByLabel('Numéro Wave et Orange Money')).toHaveValue('78 365 59 83');
  await expect(page.getByText('Sans lien', { exact: true })).toBeVisible();
});

test('le seuil de stock change sans mot de passe', async ({ page }) => {
  await ouvrir(page, '/admin/reglages', (e) => { e.reglages.orangeActif = true; });
  await expect(page.getByText('Actif', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ajouter une pièce, seuil d’alerte' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await toastDit(page, 'Réglages enregistrés');
  await page.reload();
  await expect(page.getByLabel('Nombre de pièces, seuil d’alerte')).toHaveValue('3');
});

test('vidéos et textes de l’accueil', async ({ page }) => {
  await ouvrir(page, '/admin/reglages');
  await page.getByRole('link', { name: /Vidéos et textes de l’accueil/ }).click();
  await titre(page, 'Accueil du site');
  await verifierEcran(page);
  await capture(page, '09-accueil', true);
  const cartes = page.getByRole('listitem', { name: /^Vidéo/ });
  await expect(cartes).toHaveCount(3);
  await page.getByRole('button', { name: 'Ajouter une phrase' }).click();
  await page.getByLabel('Phrase 3', { exact: true }).fill('Dakar vous va si bien');
  await page.getByRole('button', { name: 'Retirer la vidéo 1' }).click();
  await expect(cartes).toHaveCount(2);
  await annuler(page);
  await expect(cartes).toHaveCount(3);
  await page.getByRole('button', { name: 'Retirer la vidéo 1' }).click();
  await page.getByLabel('Ajouter une vidéo').setInputFiles('apps/web/public/videos/v1.mp4');
  await expect(cartes).toHaveCount(3);
  await cartes.nth(2).getByLabel('Au toucher, elle mène à').selectOption({ label: 'Robes' });
  await page.getByRole('button', { name: 'Monter la vidéo 3' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await toastDit(page, 'L’accueil est à jour');
  const accueil = await page.evaluate(() => (JSON.parse(localStorage.getItem('gc-exemple')!) as { reglages: { accueil: { videos: { id: string; affiche: string; lien: string }[]; phrases: string[] } } }).reglages.accueil);
  expect(accueil.phrases).toEqual(['Gnagnista Collection', 'Entrez, on vous habille', 'Dakar vous va si bien']);
  expect(accueil.videos.map((v) => v.id.replace(/^blob:.*/, 'blob'))).toEqual(['/videos/v2.mp4', 'blob', '/videos/v3.mp4']);
  expect(accueil.videos[1]).toMatchObject({ lien: '/boutique?categorie=robes', affiche: expect.stringMatching(/^blob:/) as unknown as string });
  await annuler(page);
  await expect(page.getByLabel('Phrase 3', { exact: true })).toHaveCount(0);
});
