import type { Page } from '@playwright/test';
import { annuler, capture, expect, ouvrir, test, titre, toastDit, verifierEcran } from './outils';

const ligne = (page: Page, nom: string) => page.getByRole('main').getByRole('link', { name: new RegExp(nom) });
const jourDans = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

test('met deux articles en promo avec une date de fin, puis annule', async ({ page }) => {
  await ouvrir(page, '/admin/promos');
  await titre(page, 'Promos');
  await expect(ligne(page, 'Ensemble Sira rouge')).toContainText('20 000 FCFA au lieu de 25 000 FCFA');
  await verifierEcran(page);
  await capture(page, '04-promos');
  await page.getByRole('link', { name: 'Faire une promo' }).click();
  await page.getByRole('button', { name: 'Mettre en promo' }).click();
  await expect(page.getByText('Choisissez une réduction entre 1 et 90 %.')).toBeVisible();
  await expect(page.getByText('Choisissez au moins un article.')).toBeVisible();
  await expect(page.getByText('Choisissez le dernier jour de la promo.')).toBeVisible();
  await expect(page.getByText('Choisissez une réduction entre 1 et 90 %.')).toBeInViewport({ ratio: 1 });

  await page.getByRole('button', { name: '−30 %' }).click();
  await expect(page.getByText('La cliente verra −30 %')).toBeVisible();
  await page.getByLabel('Dernier jour').fill(jourDans(5));
  await page.getByRole('checkbox', { name: /Robe Awa/ }).check();
  await page.getByRole('checkbox', { name: /Ensemble Sira marine/ }).check();
  // Le prix se voit avant d'enregistrer, et c'est bien lui qui est enregistré.
  await expect(page.getByText('10 500 FCFA au lieu de 15 000 FCFA')).toBeVisible();
  await expect(page.getByText('17 500 FCFA au lieu de 25 000 FCFA')).toBeVisible();
  await verifierEcran(page);
  await capture(page, '04-regler', true);
  await page.getByRole('button', { name: 'Mettre 2 articles en promo' }).click();
  await toastDit(page, '2 articles en promo');
  await expect(ligne(page, 'Robe Awa')).toContainText('10 500 FCFA');
  await expect(ligne(page, 'Robe Awa')).toContainText('−30 %');
  await annuler(page);
  await expect(ligne(page, 'Robe Awa')).toHaveCount(0);
  await expect(ligne(page, 'Ensemble Sira rouge')).toBeVisible();
});

test('prolonge une promo, puis l’arrête', async ({ page }) => {
  await ouvrir(page, '/admin/promos');
  await ligne(page, 'Ensemble Sira rouge').click();
  await titre(page, 'Modifier la promo');
  await expect(page.getByLabel('Prix promo (FCFA)')).toHaveValue('20000');
  await page.getByLabel('Prix promo (FCFA)').fill('25000');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Trop élevé : Ensemble Sira rouge coûte 25 000 FCFA.')).toBeVisible();
  await page.getByRole('button', { name: '−20 %' }).click();
  await expect(page.getByText('La cliente verra 20 000 FCFA au lieu de 25 000 FCFA, soit −20 %')).toBeVisible();
  await page.getByRole('button', { name: 'Un prix' }).click();
  await page.getByLabel('Prix promo (FCFA)').fill('19000');
  await expect(page.getByText('La cliente verra 19 000 FCFA au lieu de 25 000 FCFA, soit −24 %')).toBeVisible();
  await verifierEcran(page);
  await capture(page, '04-prolonger');
  await page.getByLabel('Dernier jour').fill('');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Choisissez le dernier jour de la promo.')).toBeVisible();
  await page.getByLabel('Dernier jour').fill(jourDans(-1));
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Choisissez aujourd’hui ou une date à venir.')).toBeVisible();
  await expect(page.getByLabel('Prix promo (FCFA)')).toHaveValue('19000');
  await page.getByRole('button', { name: '7 jours' }).click();
  await expect(page.getByLabel('Dernier jour')).toHaveValue(jourDans(6));
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await toastDit(page, 'Ensemble Sira rouge : 19 000 FCFA');

  await ligne(page, 'Ensemble Sira rouge').click();
  await page.getByRole('button', { name: 'Arrêter la promo' }).click();
  await toastDit(page, 'Le prix revient à 25 000 FCFA');
  await expect(ligne(page, 'Ensemble Sira rouge')).toHaveCount(0);
  await annuler(page);
  await expect(ligne(page, 'Ensemble Sira rouge')).toContainText('19 000 FCFA');
});

test('l’alerte d’une promo bientôt finie ouvre la promo à prolonger', async ({ page }) => {
  await ouvrir(page, '/admin/alertes', (e) => { e.produits[0]!.promoFin = new Date(Date.now() + 3_600_000).toISOString(); });
  await page.getByRole('link', { name: /Promo bientôt finie : Ensemble Sira rouge/ }).click();
  await titre(page, 'Modifier la promo');
});

test('une ancienne promo sans date : elle continue, et « Annuler » demande son dernier jour', async ({ page }) => {
  await ouvrir(page, '/admin/promos', (e) => { e.produits[0]!.promoFin = null; });
  await expect(ligne(page, 'Ensemble Sira rouge')).toContainText('Sans date de fin');
  await ligne(page, 'Ensemble Sira rouge').click();
  await page.getByRole('button', { name: 'Arrêter la promo' }).click();
  await toastDit(page, 'Le prix revient à 25 000 FCFA');
  await annuler(page);
  // L'ancien prix est déjà écrit : il ne manque que la date.
  await expect(page.getByLabel('Prix promo (FCFA)')).toHaveValue('20000');
  await expect(page.getByText('Choisissez le dernier jour de la promo.')).toBeVisible();
  await page.getByRole('button', { name: '3 jours' }).click();
  await page.getByRole('button', { name: 'Mettre 1 article en promo' }).click();
  await toastDit(page, 'Ensemble Sira rouge : 20 000 FCFA');
  await expect(ligne(page, 'Ensemble Sira rouge')).toContainText('Jusqu’au');
});
