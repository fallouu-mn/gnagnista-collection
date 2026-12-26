import type { Page } from '@playwright/test';
import { annuler, capture, expect, ouvrir, test, titre, toastDit, verifierEcran, video } from './outils';

const FICHIER = 'apps/web/public/videos/v1.mp4';
const ligne = (page: Page, nom: string) => page.getByRole('main').getByRole('link', { name: new RegExp(nom) });
const bouton = (page: Page, name: string | RegExp) => page.getByRole('main').getByRole('button', { name, exact: true });
const choisir = (page: Page, fichier: Parameters<ReturnType<Page['getByLabel']>['setInputFiles']>[0] = FICHIER) => page.getByLabel('Choisir une vidéo').setInputFiles(fichier);
const article = (page: Page, nom: string) => page.getByRole('checkbox', { name: new RegExp(nom) });
const videos = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('gc-exemple')!) as { videos: { titre: string; articles: string[]; publiee: boolean }[] }).videos);

test('ajouter une vidéo : conseils, envoi, articles, publier, masquer, supprimer et annuler', async ({ page }) => {
  await ouvrir(page, '/admin/plus');
  await expect(ligne(page, 'Vidéos')).toContainText('Aucune vidéo en ligne');
  await ligne(page, 'Vidéos').click();
  await titre(page, 'Vidéos');
  await expect(page.getByText('Aucune vidéo pour le moment.')).toBeVisible();
  await verifierEcran(page);
  await capture(page, '09-videos-vide');
  await page.getByRole('link', { name: 'Ajouter une vidéo' }).click();
  await titre(page, 'Nouvelle vidéo');
  // Dit avant le choix.
  await expect(page.getByText('30 secondes maximum.')).toBeVisible();
  await expect(page.getByText('Pour une belle image, choisissez la vidéo d’origine, dans votre galerie.')).toBeVisible();
  await verifierEcran(page);
  await capture(page, '09-video-choix');

  await choisir(page);
  await expect(page.getByRole('progressbar', { name: 'Envoi de la vidéo' })).toBeVisible();
  await expect(bouton(page, 'Envoi de la vidéo…')).toHaveAttribute('aria-disabled', 'true');
  // La saisie marche pendant l'envoi.
  await page.getByLabel('Titre (facultatif)').fill('La robe Awa');
  await article(page, 'Robe Awa léopard').check();
  await expect(page.getByText('Vidéo envoyée.')).toBeVisible();
  await article(page, 'Ensemble Sira rouge').check();
  await article(page, 'marine').first().check();
  await expect(page.getByText('3 articles choisis. Pour en changer, retirez-en un.')).toBeVisible();
  await expect(page.getByRole('checkbox', { disabled: true }).first()).toBeAttached();
  await article(page, 'marine').first().uncheck();
  await verifierEcran(page);
  await capture(page, '09-video-fiche', true);
  await bouton(page, 'Publier').click();
  await toastDit(page, 'Vidéo publiée');
  await expect(ligne(page, 'La robe Awa')).toContainText('En ligne');
  await expect(ligne(page, 'La robe Awa')).toContainText('Robe Awa léopard, Ensemble Sira rouge');
  expect((await videos(page))[0]).toMatchObject({ titre: 'La robe Awa', articles: ['ex-awa', 'ex-rouge'], publiee: true });
  await verifierEcran(page);
  await capture(page, '09-videos');

  await ligne(page, 'La robe Awa').click();
  await expect(page.getByRole('link', { name: 'Voir dans la boutique' })).toBeVisible();
  await bouton(page, 'Masquer').click();
  await toastDit(page, 'Vidéo masquée');
  await expect(ligne(page, 'La robe Awa')).toContainText('Masquée');
  await annuler(page);
  await expect(ligne(page, 'La robe Awa')).toContainText('En ligne');

  await ligne(page, 'La robe Awa').click();
  await bouton(page, 'Supprimer cette vidéo').click();
  await toastDit(page, 'Vidéo supprimée');
  await expect(ligne(page, 'La robe Awa')).toHaveCount(0);
  await annuler(page);
  await expect(ligne(page, 'La robe Awa')).toContainText('En ligne');
});

test('une vidéo trop longue ne part pas, et le message dit quoi faire', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(HTMLMediaElement.prototype, 'duration', { get: () => 48 }); });
  await ouvrir(page, '/admin/videos/nouvelle');
  await choisir(page);
  await expect(page.getByRole('alert').filter({ hasText: 'Votre vidéo' })).toHaveText('Votre vidéo dure 48 secondes. Le maximum est 30. Coupez-la en deux dans votre galerie, puis ajoutez les deux parties.');
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  expect(await videos(page)).toEqual([]);
  await verifierEcran(page);
  await capture(page, '09-video-trop-longue');
  await expect(page.getByText('Choisir une autre vidéo')).toBeVisible();
});

test('une durée illisible sur le téléphone se vérifie après l’envoi', async ({ page }) => {
  await ouvrir(page, '/admin/videos/nouvelle');
  await choisir(page, { name: 'film.mov', mimeType: 'video/quicktime', buffer: Buffer.from('pas une vidéo') });
  await expect(page.getByText('Ce fichier n’est pas une vidéo. Choisissez-en une dans votre galerie.')).toBeVisible();
  // On peut en choisir une autre tout de suite.
  await choisir(page);
  await expect(page.getByText('Vidéo envoyée.')).toBeVisible();
  await bouton(page, 'Enregistrer').click();
  await toastDit(page, 'Vidéo enregistrée');
  await expect(ligne(page, 'Vidéo du')).toHaveCount(1);
  await expect(ligne(page, 'Vidéo du')).toContainText('Masquée');
});

test('la connexion coupe pendant l’envoi : il reprend tout seul', async ({ page, context }) => {
  await ouvrir(page, '/admin/videos/nouvelle');
  await choisir(page);
  await expect(page.getByRole('progressbar')).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText('La connexion a coupé. L’envoi reprend tout seul.')).toBeVisible();
  await capture(page, '09-video-coupure');
  await context.setOffline(false);
  await expect(page.getByText('Vidéo envoyée.')).toBeVisible();
});

test('quitter pendant l’envoi le dit', async ({ page }) => {
  await ouvrir(page, '/admin/videos');
  await page.getByRole('link', { name: 'Ajouter une vidéo' }).click();
  await choisir(page);
  await expect(page.getByRole('progressbar')).toBeVisible();
  await page.getByRole('button', { name: 'Retour' }).click();
  await toastDit(page, 'Envoi arrêté');
  await expect(page.getByText('Aucune vidéo pour le moment.')).toBeVisible();
});

test('états de la liste : en ligne, masquée, se prépare, et la limite de 20', async ({ page }) => {
  await ouvrir(page, '/admin/videos', (e) => {
    e.videos = Array.from({ length: 22 }, (_, i) => video(i + 1, { titre: `Essai ${i + 1}`, publiee: i < 20, prete: i !== 2, vues: i === 0 ? 1200 : 0 }));
  });
  await expect(ligne(page, 'Essai 1 ')).toHaveCount(0);
  await expect(ligne(page, '^Essai 1[^0-9]')).toContainText('1200 vues en 30 jours');
  await expect(ligne(page, '^Essai 3[^0-9]')).toContainText('Se prépare');
  await expect(ligne(page, 'Essai 21')).toContainText('Masquée');
  await expect(page.getByText('20 en ligne, sur 20 au plus.')).toBeVisible();
  await capture(page, '09-videos-liste');
  await ligne(page, 'Essai 21').click();
  await bouton(page, 'Publier').click();
  await toastDit(page, 'Vous avez déjà 20 vidéos en ligne.');
  await page.goto('/admin/videos/video-3');
  await expect(page.getByText('La préparation prend plus de temps que prévu.')).toBeVisible();
  await page.goto('/admin/videos/inconnue');
  await expect(page.getByText('Cette vidéo n’existe plus.')).toBeVisible();
});
