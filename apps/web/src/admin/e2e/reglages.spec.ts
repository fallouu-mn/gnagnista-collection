import type { ADeuxReglage, ProduitAdmin } from '@gnagnista/shared';
import type { Page } from '@playwright/test';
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
  await page.getByRole('link', { name: /Vidéos, duos et textes de l’accueil/ }).click();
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

test('sans vidéo à elle, la page dit que celles du site s’affichent ; une seule des siennes les remplace', async ({ page }) => {
  await ouvrir(page, '/admin/reglages/accueil', (e) => { e.reglages.accueil.videos = []; });
  const mot = page.getByText('l’accueil montre les trois vidéos livrées avec le site');
  await expect(mot).toBeVisible();
  await verifierEcran(page);
  await page.getByLabel('Ajouter une vidéo').setInputFiles('apps/web/public/videos/v1.mp4');
  // L'écran se laisse 15 secondes pour ouvrir la vidéo : un PC chargé en prend plus de 5.
  await expect(page.getByRole('listitem', { name: /^Vidéo/ })).toHaveCount(1, { timeout: 15_000 });
  await expect(mot).toHaveCount(0);
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await toastDit(page, 'L’accueil est à jour');
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('gc-exemple')!) as { reglages: { accueil: { videos: unknown[] } } }).reglages.accueil.videos.length)).toBe(1);
});

const duo = (page: Page, rang: number) => page.getByRole('listitem', { name: `Duo ${rang}`, exact: true });
const aDeuxGarde = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('gc-exemple')!) as { reglages: { accueil: { aDeux: ADeuxReglage } } }).reglages.accueil.aDeux);

test('un duo : deux articles, un nom, une photo et ses deux boutons', async ({ page }) => {
  await ouvrir(page, '/admin/reglages/accueil', (e) => { e.reglages.accueil.aDeux.duos = []; });
  await expect(page.getByText('Sans duo, la section reste cachée sur l’accueil.')).toBeVisible();
  await expect(page.getByLabel('Titre de la section')).toHaveValue('À porter à deux');
  await expect(page.getByLabel('Phrase de la section')).toHaveValue(/^Deux articles qui vont bien ensemble\./);
  await page.getByRole('button', { name: 'Ajouter un duo' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Donnez un nom court au duo.')).toBeVisible();
  await expect(page.getByText('Choisissez les deux articles.')).toBeVisible();

  await page.getByLabel('Nom du duo 1').fill('Rouge et marine');
  await duo(page, 1).getByLabel('Article 1').selectOption({ label: 'Ensemble Sira rouge' });
  // Un article ne se choisit pas deux fois dans le même duo.
  await expect(duo(page, 1).getByLabel('Article 2').getByRole('option', { name: 'Ensemble Sira rouge' })).toHaveCount(0);
  await duo(page, 1).getByLabel('Article 2').selectOption({ label: 'Ensemble Sira marine' });
  await expect(duo(page, 1).getByRole('group', { name: 'Place des boutons' })).toHaveCount(0);
  await duo(page, 1).getByLabel('Choisir une photo').setInputFiles('apps/web/public/photos/duo1.jpg');
  const un = duo(page, 1).getByRole('button', { name: 'Placer le bouton 1, Ensemble Sira rouge' });
  const deux = duo(page, 1).getByRole('button', { name: 'Placer le bouton 2, Ensemble Sira marine' });
  await expect(deux).toBeVisible();
  await verifierEcran(page);
  await capture(page, '09-duo', true);

  // Au milieu de l'écran : plus bas, la barre « Enregistrer » le couvre.
  await deux.evaluate((e) => { e.scrollIntoView({ block: 'center', behavior: 'instant' }); });
  const avant = [(await un.boundingBox())!, (await deux.boundingBox())!] as const;
  // Saisi par son bord, le bouton ne saute pas : il suit exactement le doigt.
  await page.mouse.move(avant[1].x + 8, avant[1].y + 8);
  await page.mouse.down();
  await page.mouse.move(avant[1].x - 12, avant[1].y + 48, { steps: 6 });
  await page.mouse.up();
  const apres = [(await un.boundingBox())!, (await deux.boundingBox())!] as const;
  expect(Math.abs(apres[1].x - avant[1].x + 20)).toBeLessThan(1.5);
  expect(Math.abs(apres[1].y - avant[1].y - 40)).toBeLessThan(1.5);
  expect(Math.abs(apres[0].x - avant[0].x) + Math.abs(apres[0].y - avant[0].y)).toBeLessThan(1.5);
  await un.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByText(/^Ensemble Sira rouge : \d+ % depuis la gauche/)).toBeAttached();
  expect((await un.boundingBox())!.x).toBeGreaterThan(apres[0].x + 4);
  expect((await un.boundingBox())!.y).toBeGreaterThan(apres[0].y + 4);

  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await toastDit(page, 'L’accueil est à jour');
  const { duos } = await aDeuxGarde(page);
  expect(duos).toMatchObject([{ nom: 'Rouge et marine', produits: ['ex-rouge', 'ex-marine'], photo: expect.stringMatching(/^blob:/) as unknown as string }]);
  expect(duos[0]!.points![1].x).toBeLessThan(75);
  // Une autre photo : les boutons repartent de leur place de départ.
  await duo(page, 1).getByLabel('Changer la photo').setInputFiles('apps/web/public/photos/duo2.jpg');
  await expect(page.getByRole('button', { name: 'Remettre les boutons à leur place de départ' })).toHaveCount(0);
  await expect(deux).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect.poll(async () => (await aDeuxGarde(page)).duos[0]!.points).toBeNull();
});

test('l’admin explique pourquoi un duo est caché, et il revient avec le stock', async ({ page }) => {
  await ouvrir(page, '/admin/reglages/accueil', (e) => { e.produits.find((p) => p.id === 'ex-marine')!.variantes.forEach((v) => { v.stock = 0; }); e.produits.find((p) => p.id === 'ex-jaune')!.statut = 'MASQUE'; });
  await expect(duo(page, 1).getByRole('status')).toContainText(/Ensemble Sira marine.*est.*Sold out/);
  await expect(duo(page, 2).getByRole('status')).toContainText(/Ensemble Mame jaune.*est masqué/);
  await verifierEcran(page);
  await duo(page, 2).getByLabel('Article 1').selectOption({ label: 'Robe Awa léopard' });
  await expect(duo(page, 2).getByRole('status')).toHaveCount(0);
  await page.goto('/admin/produits/ex-marine');
  await page.getByRole('button', { name: 'Corriger le stock' }).first().click();
  await page.getByRole('button', { name: /^Ajouter une pièce/ }).first().click();
  await page.getByRole('button', { name: /^Enregistrer/ }).click();
  await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem('gc-exemple')!) as { produits: ProduitAdmin[] }).produits.find((p) => p.id === 'ex-marine')!.variantes.some((v) => v.stock > 0))).toBe(true);
  await page.goto('/admin/reglages/accueil');
  await expect(duo(page, 1)).toBeVisible();
  await expect(duo(page, 2).getByRole('status')).toBeVisible();
  await expect(duo(page, 1).getByRole('status')).toHaveCount(0);
});

test('la section se cache avec son interrupteur, change de texte, et un duo retiré revient', async ({ page }) => {
  await ouvrir(page, '/admin/reglages/accueil');
  await expect(page.getByRole('button', { name: 'Ajouter un duo' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Retirer le duo 1' }).click();
  await expect(duo(page, 1).getByLabel('Nom du duo 1')).toHaveValue('Jaune et cacao');
  await annuler(page);
  await expect(page.getByLabel('Nom du duo 2')).toHaveValue('Jaune et cacao');
  await page.getByLabel('Titre de la section').fill('');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Écrivez le titre de la section.')).toBeVisible();
  await page.getByLabel('Titre de la section').fill('Entre amies');
  const interrupteur = page.getByRole('switch', { name: 'Montrer cette section' });
  await expect(interrupteur).toBeChecked();
  await interrupteur.focus();
  await page.keyboard.press('Space');
  await expect(page.getByText('La section est cachée.')).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await toastDit(page, 'L’accueil est à jour');
  expect(await aDeuxGarde(page)).toMatchObject({ visible: false, titre: 'Entre amies', duos: [{ nom: 'Rouge et marine' }, { nom: 'Jaune et cacao' }] });
  await annuler(page);
  await expect(page.getByLabel('Titre de la section')).toHaveValue('À porter à deux');
  await expect(interrupteur).toBeChecked();
});
