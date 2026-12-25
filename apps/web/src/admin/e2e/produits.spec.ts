import type { Page } from '@playwright/test';
import { annuler, capture, expect, ouvrir, test, titre, toastDit, verifierEcran } from './outils';

const ligne = (page: Page, nom: string) => page.getByRole('link', { name: new RegExp(nom) });

test('la liste montre l’état de chaque article et se cherche', async ({ page }) => {
  await ouvrir(page, '/admin/produits', (e) => { e.produits[1]!.statut = 'MASQUE'; e.produits[4]!.variantes[0]!.stock = 0; });
  await titre(page, 'Produits');
  await expect(ligne(page, 'Ensemble Sira rouge')).toContainText('20 000 FCFA en promo');
  await expect(ligne(page, 'Ensemble Sira rouge')).toContainText('−20 %');
  await expect(ligne(page, 'Robe Awa')).toContainText('Masqué');
  await expect(page.getByRole('link', { name: /^Ensemble Mame cacao/ })).toContainText('Sold out');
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
  await toastDit(page, 'Vendu à 20 000 FCFA. Stock : 5 vers 4');
  await annuler(page);
  await toastDit(page, 'Vente annulée');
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

test('« Corriger le stock » change plusieurs tailles d’un coup, sans vente, et s’annule', async ({ page }) => {
  await ouvrir(page, '/admin/produits/ex-rouge');
  const stock = (t: string) => page.getByRole('status', { name: `Stock, taille ${t}` });
  await page.getByRole('button', { name: 'Corriger le stock' }).click();
  const panneau = page.getByRole('dialog', { name: 'Corriger le stock' });
  await panneau.getByLabel('Nombre de pièces, taille S').fill('12');
  await panneau.getByRole('button', { name: 'Retirer une pièce, taille M' }).click();
  await capture(page, '02-corriger-stock');
  await panneau.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(panneau).toHaveCount(0);
  await toastDit(page, 'Taille S : 3 vers 12, Taille M : 5 vers 4');
  await expect(stock('S')).toHaveText('12');
  const ventes = () => page.evaluate(() => (JSON.parse(localStorage.getItem('gc-exemple')!) as { ventes: unknown[] }).ventes.length);
  expect(await ventes()).toBe(0);
  await annuler(page);
  await expect(stock('S')).toHaveText('3');
  await expect(stock('M')).toHaveText('5');
  // Rien de changé : le panneau se ferme, sans rien envoyer.
  await page.getByRole('button', { name: 'Corriger le stock' }).click();
  await panneau.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(panneau).toHaveCount(0);
  await page.getByRole('button', { name: 'Vendu : une pièce en moins, taille S' }).click();
  await toastDit(page, 'Stock : 3 vers 2');
  expect(await ventes()).toBe(1);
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

test('« Sold out » : remettre du stock, masquer ou supprimer depuis la liste', async ({ page }) => {
  await ouvrir(page, '/admin/produits?q=mame', (e) => { for (const id of ['ex-jaune', 'ex-marron']) e.produits.find((p) => p.id === id)!.variantes.forEach((v) => { v.stock = 0; }); });
  const cacao = page.getByRole('link', { name: /^Ensemble Mame cacao/ });
  const jaune = page.getByRole('link', { name: /^Ensemble Mame jaune/ });
  // Il est en promo, mais « Sold out » passe devant.
  await expect(jaune).toContainText('Sold out');
  await expect(jaune).not.toContainText('−15 %');
  await verifierEcran(page);
  await capture(page, '02-sold-out');

  await page.getByRole('button', { name: 'Masquer : Ensemble Mame cacao' }).click();
  await toastDit(page, 'Ensemble Mame cacao n’est plus en ligne');
  await expect(cacao).toContainText('Masqué');
  await annuler(page);
  await expect(cacao).toContainText('Sold out');

  await page.getByRole('button', { name: 'Supprimer : Ensemble Mame cacao' }).click();
  await toastDit(page, 'Ensemble Mame cacao est dans la corbeille');
  await expect(cacao).toHaveCount(0);
  await expect(page).toHaveURL('/admin/produits?q=mame');
  await annuler(page);
  await expect(cacao).toContainText('Sold out');

  await page.getByRole('link', { name: 'Remettre du stock : Ensemble Mame jaune' }).click();
  await titre(page, 'Stock');
  await expect(page.getByRole('main')).toContainText('Sold out');
  await page.getByRole('button', { name: 'Corriger le stock' }).click();
  await page.getByRole('button', { name: 'Ajouter une pièce, taille unique' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('status', { name: 'Stock, taille unique' })).toHaveText('1');
  await expect(page.getByRole('main')).not.toContainText('Sold out');
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(jaune).toContainText('1 en stock');
  await expect(jaune).toContainText('−15 %');
});

test('une boutique vide invite à commencer', async ({ page }) => {
  await ouvrir(page, '/admin/produits', (e) => { e.produits = []; });
  await expect(page.getByText('Votre boutique est vide.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ajouter un produit' })).toBeVisible();
});
