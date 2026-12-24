import type { Page } from '@playwright/test';
import { annuler, capture, expect, ouvrir, test, titre, toastDit, verifierEcran } from './outils';

const ligne = (page: Page, nom: string) => page.getByRole('link', { name: new RegExp(nom) });

test('la liste montre l’état de chaque article et se cherche', async ({ page }) => {
  await ouvrir(page, '/admin/produits', (e) => { e.produits[1]!.statut = 'MASQUE'; e.produits[4]!.variantes[0]!.stock = 0; });
  await titre(page, 'Produits');
  await expect(ligne(page, 'Ensemble Sira rouge')).toContainText('20 000 FCFA en promo');
  await expect(ligne(page, 'Ensemble Sira rouge')).toContainText('−20 %');
  await expect(ligne(page, 'Robe Awa')).toContainText('Masqué');
  await expect(ligne(page, 'Ensemble Mame cacao')).toContainText('Épuisé');
  await verifierEcran(page);
  await capture(page, '02-produits');
  await page.getByRole('searchbox', { name: 'Chercher un produit' }).fill('leopard');
  await expect(page.getByRole('main').getByRole('link', { name: /FCFA/ })).toHaveCount(1);
  // La recherche reste en revenant sur la liste.
  await ligne(page, 'Robe Awa').click();
  await titre(page, 'Stock');
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('leopard');
  await page.getByRole('searchbox').fill('zzz');
  await expect(page.getByText('Aucun produit trouvé pour « zzz ».')).toBeVisible();
});

test('une alerte attend que le message du geste soit parti, et s’oublie après « Annuler »', async ({ page }) => {
  await ouvrir(page, '/admin/produits/ex-rouge');
  const cloche = (n: number) => expect(page.getByRole('link', { name: `Alertes, ${n} nouvelles` })).toBeVisible();
  const vendu = page.getByRole('button', { name: 'Vendu : une pièce en moins, taille S' });
  const avant = Number((await page.getByRole('link', { name: /^Alertes, \d+ nouvelles/ }).getAttribute('aria-label'))!.match(/\d+/)![0]);
  await vendu.click();
  // L'alerte est déjà comptée, mais « Annuler » reste là.
  await cloche(avant + 1);
  await toastDit(page, 'Stock : 3 vers 2');
  await annuler(page);
  await cloche(avant);
  await page.waitForTimeout(1500);
  await expect(page.getByRole('status', { name: 'Messages' })).not.toContainText('Plus que 2');
  await vendu.click();
  await cloche(avant + 1);
  await toastDit(page, 'Stock : 3 vers 2');
  await expect(page.getByRole('status', { name: 'Messages' })).toContainText('Plus que 2 : Ensemble Sira rouge, taille S', { timeout: 12_000 });
});

test('« Vendu » retire une pièce, s’annule, et s’arrête à zéro', async ({ page }) => {
  await ouvrir(page, '/admin/produits/ex-rouge');
  const stock = (t: string) => page.getByRole('status', { name: `Stock, taille ${t}` });
  const vendu = (t: string) => page.getByRole('button', { name: `Vendu : une pièce en moins, taille ${t}` });
  await expect(stock('M')).toHaveText('5');
  await verifierEcran(page);
  await capture(page, '02-stock');
  await vendu('M').click();
  await toastDit(page, 'Stock : 5 vers 4');
  await annuler(page);
  await expect(stock('M')).toHaveText('5');
  // Trois touchers rapides : trois pièces, sans en perdre.
  await vendu('S').click();
  await vendu('S').click();
  await vendu('S').click();
  await expect(stock('S')).toHaveText('0');
  await expect(vendu('S')).toHaveAttribute('aria-disabled', 'true');
  await toastDit(page, 'Stock : 1 vers 0');
  await page.reload();
  await expect(stock('S')).toHaveText('0');
  await expect(stock('M')).toHaveText('5');
});

test('masquer, puis annuler', async ({ page }) => {
  await ouvrir(page, '/admin/produits/ex-awa');
  await page.getByRole('button', { name: 'Masquer de la boutique' }).click();
  await toastDit(page, 'Robe Awa léopard n’est plus en ligne');
  await expect(page.getByRole('button', { name: 'Remettre en ligne' })).toBeVisible();
  await annuler(page);
  await expect(page.getByRole('button', { name: 'Masquer de la boutique' })).toBeVisible();
});

test('supprimer, annuler, puis remettre depuis la corbeille', async ({ page }) => {
  await ouvrir(page, '/admin/produits');
  await ligne(page, 'Robe Awa').click();
  await page.getByRole('button', { name: 'Supprimer ce produit' }).click();
  await toastDit(page, 'Robe Awa léopard est dans la corbeille');
  await titre(page, 'Produits');
  await expect(ligne(page, 'Robe Awa')).toHaveCount(0);
  await annuler(page);
  // « Annuler » rend l'ancien statut : l'article est toujours en ligne.
  await expect(ligne(page, 'Robe Awa')).toBeVisible();
  await expect(ligne(page, 'Robe Awa')).not.toContainText('Masqué');

  await ligne(page, 'Robe Awa').click();
  await page.getByRole('button', { name: 'Supprimer ce produit' }).click();
  await page.getByRole('link', { name: 'Corbeille (1)' }).click();
  await expect(page.getByText('Encore 30 jours')).toBeVisible();
  await verifierEcran(page);
  await capture(page, '02-corbeille');
  await page.getByRole('button', { name: 'Remettre Robe Awa léopard' }).click();
  await toastDit(page, 'L’article est masqué');
  await expect(page.getByText('La corbeille est vide.')).toBeVisible();
});

test('une boutique vide invite à commencer', async ({ page }) => {
  await ouvrir(page, '/admin/produits', (e) => { e.produits = []; });
  await expect(page.getByText('Votre boutique est vide.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ajouter un produit' })).toBeVisible();
});
