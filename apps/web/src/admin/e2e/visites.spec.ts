import { capture, commande, expect, ouvrir, test, titre, verifierEcran } from './outils';

test('chiffres par période, parcours, provenance et produits', async ({ page }) => {
  await ouvrir(page, '/admin/visites');
  await titre(page, 'Visites');
  const hero = page.getByRole('region', { name: 'Visiteuses' });
  await expect(hero).toContainText('333visiteuses sur 7 jours');
  await expect(hero).toContainText('47 de plus que les 7 jours d’avant');
  await expect(page.getByText('Ont regardé un produit')).toBeVisible();
  await verifierEcran(page);
  await capture(page, '10-visites');
  await capture(page, '10-visites-entier', true);
  await page.getByText('Voir chaque jour').click();
  await expect(page.getByRole('group').getByRole('listitem')).toHaveCount(7);
  await page.getByRole('button', { name: 'Commandés' }).click();
  await expect(page.getByText(/ajouts? au panier, 2 commandes/).first()).toBeVisible();
  await page.getByRole('button', { name: '30 jours' }).click();
  await expect(hero).toContainText('sur 30 jours');
  await verifierEcran(page);
  await capture(page, '10-visites-30');
  await page.getByRole('button', { name: 'Aujourd’hui' }).click();
  await expect(hero).toContainText('aujourd’hui');
  await expect(page.getByText('Voir chaque jour')).toHaveCount(0);
});

test('journal : filtres, puis fiche et commande', async ({ page }) => {
  await ouvrir(page, '/admin/visites', (e) => { e.commandes = [commande({ reference: 'GNA-0041', prenom: 'Aminata' })]; });
  const visites = page.getByRole('main').getByRole('link', { name: /^Visiteuse/ });
  await expect(visites).toHaveCount(3);
  await page.getByRole('button', { name: 'Panier rempli sans commande' }).click();
  await expect(visites).toHaveText([/Visiteuse 127.*Panier sans commande/]);
  await page.getByLabel('Provenance').selectOption('TikTok');
  await expect(page.getByText('Aucune visite avec ces filtres.')).toBeVisible();
  await page.getByRole('button', { name: 'Panier rempli sans commande' }).click();
  await visites.first().click();
  await titre(page, 'Visiteuse 128');
  await expect(page.getByText('venue de TikTok, sur téléphone')).toBeVisible();
  await expect(page.getByRole('listitem').first()).toContainText('Arrive sur l’accueil');
  await expect(page.getByText('Ajoute Robe Awa léopard, taille M, au panier')).toBeVisible();
  await verifierEcran(page);
  await capture(page, '10-visiteuse', true);
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByLabel('Provenance')).toHaveValue('TikTok');
  await visites.first().click();
  await page.getByRole('link', { name: 'Voir la commande GNA-0041' }).click();
  await titre(page, 'GNA-0041');
  await page.goto('/admin/visites/inconnue');
  await expect(page.getByText('Cette visite a été effacée.')).toBeVisible();
});
