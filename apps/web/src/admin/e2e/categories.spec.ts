import type { Page } from '@playwright/test';
import { annuler, capture, expect, ouvrir, test, titre, toastDit, verifierEcran } from './outils';

const noms = (page: Page) => page.getByRole('main').getByRole('link', { name: /^Modifier/ });
const ordre = async (page: Page, ...attendu: string[]) => { await expect(noms(page)).toHaveCount(attendu.length); await expect.poll(() => noms(page).evaluateAll((l) => l.map((a) => a.getAttribute('aria-label')!.slice(9)))).toEqual(attendu); };

test('créer, ordonner, renommer', async ({ page }) => {
  await ouvrir(page, '/admin/categories');
  await titre(page, 'Catégories');
  await ordre(page, 'Ensembles', 'Robes', 'Jupes');
  await expect(page.getByText('Vide, affichée « Bientôt »')).toBeVisible();
  await verifierEcran(page);
  await capture(page, '06-categories');

  await page.getByLabel('Nouvelle catégorie').fill('robes');
  await page.getByRole('button', { name: 'Ajouter' }).click();
  await expect(page.getByText('Cette catégorie existe déjà.')).toBeVisible();
  await page.getByLabel('Nouvelle catégorie').fill('T-shirts');
  await page.getByRole('button', { name: 'Ajouter' }).click();
  await toastDit(page, 'Catégorie « T-shirts » créée');
  await ordre(page, 'Ensembles', 'Robes', 'Jupes', 'T-shirts');

  await page.getByRole('button', { name: 'Monter T-shirts' }).click();
  await toastDit(page, '« T-shirts » monte');
  await ordre(page, 'Ensembles', 'Robes', 'T-shirts', 'Jupes');
  await annuler(page);
  await ordre(page, 'Ensembles', 'Robes', 'Jupes', 'T-shirts');

  await page.getByRole('link', { name: 'Modifier Robes' }).click();
  await page.getByLabel('Nom de la catégorie').fill('Belles robes');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await toastDit(page, 'Catégorie renommée « Belles robes »');
  await ordre(page, 'Ensembles', 'Belles robes', 'Jupes', 'T-shirts');
  await annuler(page);
  await ordre(page, 'Ensembles', 'Robes', 'Jupes', 'T-shirts');
});

test('image, visibilité et guide des tailles', async ({ page }) => {
  await ouvrir(page, '/admin/categories/cat-robes', (e) => { e.categories[1]!.guideTailles = null; });
  await titre(page, 'Catégorie');
  await expect(page.getByText('Facultatif. C’est la seule photo affichée à côté du nom sur l’accueil.')).toBeVisible();
  await page.getByLabel('Choisir une photo').setInputFiles('apps/web/public/photos/awa1.jpg');
  await expect(page.getByRole('img', { name: 'Image' })).toBeVisible();
  await page.getByText('Visible dans la boutique').click();
  await page.getByRole('button', { name: 'Remplir un guide' }).click();
  await expect(page.getByLabel('Taille, ligne 3')).toHaveValue('L');
  for (const [i, p, h] of [[1, '84-88', '90-94'], [2, '89-94', '95-100']] as const) {
    await page.getByLabel(`Poitrine, ligne ${i}`).fill(p);
    await page.getByLabel(`Hanches, ligne ${i}`).fill(h);
  }
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Écrivez les mesures de la taille L, ou retirez la ligne.')).toBeVisible();
  await page.getByRole('button', { name: 'Retirer la ligne L' }).click();
  await verifierEcran(page);
  await capture(page, '06-categorie', true);
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await toastDit(page, '« Robes » est à jour');
  await expect(page.getByText('1 produit, masquée')).toBeVisible();
  await page.getByRole('link', { name: 'Modifier Robes' }).click();
  await expect(page.getByRole('img', { name: 'Image' })).toBeVisible();
  await expect(page.getByLabel('Hanches, ligne 2')).toHaveValue('95-100');
});

test('la liste montre la photo choisie, ou rien ; elle se retire et revient avec « Annuler »', async ({ page }) => {
  await ouvrir(page, '/admin/categories', (e) => { e.categories[0]!.image = '/photos/rouge1.jpg'; });
  const photos = page.getByRole('main').locator('img');
  // Robes a un article avec photo : la sienne ne sert pas pour la catégorie.
  await expect(photos).toHaveCount(1);
  await expect(photos).toHaveAttribute('src', '/photos/rouge1.jpg');
  await page.getByRole('link', { name: 'Modifier Ensembles' }).click();
  await page.getByRole('button', { name: 'Retirer la photo' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await toastDit(page, '« Ensembles » est à jour');
  await ordre(page, 'Ensembles', 'Robes', 'Jupes');
  await expect(photos).toHaveCount(0);
  await annuler(page);
  await expect(photos).toHaveCount(1);
});

test('après la création, « Compléter » mène à la photo', async ({ page }) => {
  await ouvrir(page, '/admin/categories');
  await page.getByLabel('Nouvelle catégorie').fill('Foulards');
  await page.getByRole('button', { name: 'Ajouter' }).click();
  await page.getByRole('button', { name: 'Compléter' }).click();
  await titre(page, 'Catégorie');
  await expect(page.getByLabel('Choisir une photo')).toBeAttached();
});

test('supprimer en choisissant où ranger, puis annuler', async ({ page }) => {
  await ouvrir(page, '/admin/categories', (e) => { const p = e.produits.find((x) => x.id === 'ex-marron')!; p.statut = 'ARCHIVE'; p.archiveLe = new Date().toISOString(); });
  await page.getByRole('link', { name: 'Modifier Ensembles' }).click();
  await expect(page.getByText('Elle contient 4 produits, dont 1 dans la corbeille. Où les ranger ?')).toBeVisible();
  await page.getByRole('button', { name: 'Jupes' }).click();
  await page.getByRole('button', { name: 'Déplacer et supprimer' }).click();
  await toastDit(page, '4 produits dans « Jupes »');
  await ordre(page, 'Robes', 'Jupes');
  await expect(page.getByText('3 produits')).toBeVisible();
  await annuler(page);
  await ordre(page, 'Ensembles', 'Robes', 'Jupes');
  await expect(page.getByText('3 produits')).toBeVisible();
  await expect(page.getByText('Vide, affichée « Bientôt »')).toBeVisible();
  await page.getByRole('link', { name: 'Modifier Ensembles' }).click();
  await expect(page.getByLabel('Taille, ligne 4')).toHaveValue('XL');
});

test('la seule catégorie ne se supprime pas', async ({ page }) => {
  await ouvrir(page, '/admin/categories/cat-robes', (e) => { e.categories = e.categories.slice(1, 2); });
  await expect(page.getByText('C’est votre seule catégorie.')).toBeVisible();
  await expect(page.getByRole('button', { name: /supprimer/i })).toHaveCount(0);
});
