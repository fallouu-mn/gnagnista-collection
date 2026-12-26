import type { Page } from '@playwright/test';
import { avecEtat, expect, ouvrirPanier, sansDebordement, test } from './outils';

const ajouter = async (page: Page, slug: string, taille: string) => {
  await page.goto(`/produit/${slug}`);
  await page.getByRole('group', { name: 'Taille' }).getByRole('button', { name: taille, exact: true }).click();
  await page.getByRole('button', { name: 'Ajouter au panier' }).click();
};
const toast = (page: Page) => page.getByRole('status', { name: 'Messages' });

test('ajouter : la photo vole une fois, puis le toast et le compteur confirment', async ({ page }) => {
  await ajouter(page, 'robe-awa-leopard', 'M');
  await expect(toast(page)).toContainText('Robe Awa léopard, taille M, est dans votre panier');
  await expect(toast(page)).toContainText('Total : 15 000 FCFA');
  await expect(page.getByTestId('nombre').filter({ visible: true })).toHaveText('1');
  expect(await page.evaluate(() => localStorage.getItem('gc-vol'))).toBe('1');
  // Encore le même : un seul toast, à jour, et le bouton d'achat reste visible.
  await page.getByRole('button', { name: /Ajout/ }).click();
  await expect(toast(page)).toContainText('quantité : 2');
  await expect(toast(page).locator('p')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /Ajout/ })).toBeInViewport({ ratio: 1 });
  // Le stock est de 2 : le site refuse la troisième.
  await page.getByRole('button', { name: /Ajout/ }).click();
  await expect(toast(page)).toContainText('Vous avez déjà tout le stock en taille M');
  await expect(page.getByTestId('nombre').filter({ visible: true })).toHaveText('2');
});

test('la dernière pièce se dit', async ({ page }) => {
  await ajouter(page, 'robe-awa-leopard', 'S');
  await expect(toast(page)).toContainText('Vous avez pris la dernière pièce en taille S');
});

test('le total suit les quantités, promo comprise, et survit à un rechargement', async ({ page }) => {
  await ajouter(page, 'ensemble-sira-rouge', 'M');
  await ajouter(page, 'robe-awa-leopard', 'M');
  await ouvrirPanier(page);
  const panier = page.getByRole('dialog', { name: 'Votre panier' });
  await expect(panier.getByTestId('total')).toHaveText('35 000 FCFA');
  const rouge = panier.getByRole('group', { name: /Sira rouge/ });
  await rouge.getByRole('button', { name: 'Ajouter un' }).click();
  await expect(rouge.locator('output')).toHaveText('2');
  await expect(panier.getByTestId('total')).toHaveText('55 000 FCFA');
  await expect(panier.getByTestId('total').locator('+ span')).toHaveText('55 000 FCFA');
  await sansDebordement(page);
  await page.reload();
  await ouvrirPanier(page);
  await expect(panier.getByTestId('total')).toHaveText('55 000 FCFA');
  // Un prix trafiqué sur l'appareil ne compte pas : il sert seulement à dire que le prix a changé.
  await page.evaluate(() => localStorage.setItem('gc-panier', localStorage.getItem('gc-panier')!.replace('"prixVu":15000', '"prixVu":1')));
  await page.reload();
  await ouvrirPanier(page);
  await expect(panier.getByTestId('total')).toHaveText('55 000 FCFA');
  await expect(panier.getByRole('alert')).toContainText('Un prix a changé.');
});

test('retirer puis « Annuler » rend la même taille et la même quantité', async ({ page }) => {
  await ajouter(page, 'ensemble-sira-rouge', 'M');
  await ouvrirPanier(page);
  const panier = page.getByRole('dialog', { name: 'Votre panier' });
  const quantite = panier.getByRole('group', { name: /Sira rouge, taille M/ });
  await quantite.getByRole('button', { name: 'Ajouter un' }).click();
  await panier.getByRole('button', { name: 'Retirer Ensemble Sira rouge, taille M' }).click();
  await expect(panier).toContainText('Il est vide pour l’instant.');
  await expect(panier.locator('.dessin')).toBeVisible();
  await toast(page).getByRole('button', { name: 'Annuler' }).click();
  await expect(quantite.locator('output')).toHaveText('2');
  // Descendre à zéro retire aussi, avec le même retour possible.
  await quantite.getByRole('button', { name: 'Enlever un' }).click();
  await quantite.getByRole('button', { name: 'Enlever un' }).click();
  await expect(toast(page)).toContainText('Ensemble Sira rouge retiré du panier');
});

// « dans votre panier » arrive après le vol de la photo, ou finit pendant que « Annuler » prend sa place.
for (const vol of [true, false]) test(`le message d’ajout n’emporte jamais « Annuler », même si le téléphone se fige${vol ? ' pendant le vol de la photo' : ''}`, async ({ page }) => {
  if (!vol) await page.addInitScript(() => localStorage.setItem('gc-vol', '1'));
  await ajouter(page, 'ensemble-sira-rouge', 'M');
  await ouvrirPanier(page);
  const panier = page.getByRole('dialog', { name: 'Votre panier' });
  const retirer = panier.getByRole('button', { name: 'Retirer Ensemble Sira rouge, taille M' });
  await expect(retirer).toBeVisible();
  // La page se fige 6,5 secondes juste après le toucher : plus que la durée du message.
  await retirer.evaluate((b) => { (b as HTMLElement).click(); setTimeout(() => { const fin = performance.now() + 6500; while (performance.now() < fin); }, 30); });
  await toast(page).getByRole('button', { name: 'Annuler' }).click({ timeout: 12_000 });
  await expect(panier.getByRole('group', { name: /Sira rouge, taille M/ }).locator('output')).toHaveText('1');
});

test('un stock qui a baissé corrige le panier et le dit', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gc-panier', JSON.stringify({ version: 1, state: { lignes: [
    { slug: 'ensemble-sira-rouge', varianteId: 'ex-rouge-m', quantite: 4 }, { slug: 'robe-awa-leopard', varianteId: 'ex-awa-s', quantite: 1 }, { slug: 'parti', varianteId: 'x', quantite: 1 },
  ] } })));
  await avecEtat(page, (e) => {
    e.produits.find((p) => p.id === 'ex-rouge')!.variantes.find((v) => v.id === 'ex-rouge-m')!.stock = 2;
    e.produits.find((p) => p.id === 'ex-awa')!.variantes.find((v) => v.id === 'ex-awa-s')!.stock = 0;
  });
  await page.goto('/boutique');
  await ouvrirPanier(page);
  const panier = page.getByRole('dialog', { name: 'Votre panier' });
  await expect(panier).toContainText('Il n’en reste que 2');
  await expect(panier).toContainText('Épuisé dans cette taille');
  await expect(panier).toContainText('Un article n’est plus en vente.');
  await expect(panier.getByTestId('total')).toHaveText('40 000 FCFA');
});

test('la connexion perdue se dit, le panier reste', async ({ page, context }) => {
  await ajouter(page, 'robe-awa-leopard', 'M');
  await context.setOffline(true);
  await expect(toast(page)).toContainText('Pas de connexion. Votre panier est conservé.');
  await context.setOffline(false);
  await expect(toast(page)).toContainText('La connexion est revenue.');
});
