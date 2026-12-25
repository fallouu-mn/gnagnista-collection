import type { Page } from '@playwright/test';
import { capture, commande, expect, ouvrir, test, titre, toastDit, verifierEcran } from './outils';

const total = (page: Page) => page.getByRole('region', { name: 'Total des ventes' });
const il_y_a = (jours: number) => new Date(Date.now() - jours * 86_400_000).toISOString();
const vente = (id: string, plus: object = {}) => ({ id, produitId: 'ex-awa', varianteId: 'ex-awa-m', nom: 'Robe Awa léopard', taille: 'M', couleur: 'léopard', promo: false, prixUnitaire: 15000, creeLe: new Date().toISOString(), ...plus });

test('l’accueil montre le total du jour, et l’écran des ventes le détaille', async ({ page }) => {
  await ouvrir(page, '/admin', (e) => {
    const vendue = (reference: string, plus: object) => commande({ reference, statut: 'CONFIRMEE', confirmeeLe: new Date().toISOString(), ...plus });
    e.commandes = [
      vendue('GNA-0054', { paiement: 'WAVE' }), vendue('GNA-0053', { paiement: 'WAVE', statut: 'LIVREE' }), vendue('GNA-0052', { paiement: 'ORANGE_MONEY' }), vendue('GNA-0051', {}),
      commande({ reference: 'GNA-0050' }), vendue('GNA-0049', { statut: 'ANNULEE' }), vendue('GNA-0048', { confirmeeLe: il_y_a(3) }),
    ];
    e.ventes = [vente('v1'), vente('v2', { taille: 'S', varianteId: 'ex-awa-s' })];
  });
  const lien = page.getByRole('link', { name: /pièces vendues/ });
  await expect(lien).toContainText('110 000 FCFA');
  await expect(lien).toContainText('6 pièces vendues aujourd’hui, dont 2 hors du site');
  await verifierEcran(page);
  await capture(page, '01-accueil-ventes');
  await lien.click();
  await titre(page, 'Ventes');
  await expect(total(page)).toContainText('110 000 FCFA');
  await expect(total(page)).toContainText('4 commandes et 6 pièces vendues aujourd’hui');
  await expect(total(page)).toContainText(/Sur le site 4 pièces\s*80 000 FCFA/);
  await expect(total(page)).toContainText(/Hors du site 2 pièces\s*30 000 FCFA/);
  const main = page.getByRole('main');
  await expect(main).toContainText(/Wave2 commandes40 000 FCFA50 %/);
  await expect(main).toContainText(/Orange Money1 commande20 000 FCFA25 %/);
  await expect(main).toContainText(/À régler avec vous1 commande20 000 FCFA25 %/);
  await expect(main.getByRole('link', { name: /FCFA/ })).toHaveText([/Ensemble Sira rouge80 000 FCFA4pièces/, /Robe Awa léopard30 000 FCFA2pièces/]);
  await verifierEcran(page);
  await capture(page, '06-ventes');
  await capture(page, '06-ventes-entier', true);

  await page.getByRole('button', { name: '7 jours' }).click();
  await expect(total(page)).toContainText('130 000 FCFA');
  await expect(total(page)).toContainText('sur 7 jours');
  await page.getByRole('button', { name: 'Ce mois' }).click();
  await expect(total(page)).toContainText(/en (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)/);
  await page.getByRole('button', { name: 'Mois précédent' }).click();
  await expect(page.getByRole('button', { name: 'Mois précédent' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/periode=mois-precedent/);
});

test('annuler une vente hors du site demande confirmation, puis rend la pièce', async ({ page }) => {
  await ouvrir(page, '/admin/ventes', (e) => { e.ventes = [vente('v1')]; });
  await expect(total(page)).toContainText('15 000 FCFA');
  await expect(page.getByText('Aucune commande du site aujourd’hui.')).toBeVisible();
  const annuler = page.getByRole('button', { name: 'Annuler la vente : Robe Awa léopard, taille M, léopard' });
  await annuler.click();
  const question = page.getByRole('dialog', { name: 'Annuler cette vente ?' });
  await question.getByRole('button', { name: 'Garder la vente' }).click();
  await expect(question).toHaveCount(0);
  await expect(total(page)).toContainText('15 000 FCFA');
  await annuler.click();
  await capture(page, '06-annuler-vente');
  await question.getByRole('button', { name: 'Oui, annuler la vente' }).click();
  await toastDit(page, 'La pièce est revenue en stock');
  await expect(page.getByText(/^Aucune vente aujourd’hui\./)).toBeVisible();
  await verifierEcran(page);
  await capture(page, '06-ventes-vide');
});

test('confirmer une commande ou toucher « Vendu » change le total tout de suite', async ({ page }) => {
  await ouvrir(page, '/admin/ventes', (e) => { e.commandes = [commande()]; });
  await expect(total(page)).toContainText('0 FCFA');
  const menu = page.getByRole('navigation');
  await menu.getByRole('link', { name: /Commandes/ }).click();
  await page.getByRole('main').getByRole('link').first().click();
  await page.getByRole('button', { name: 'Confirmer' }).click();
  await toastDit(page, 'le stock a baissé');
  await menu.getByRole('link', { name: /Produits/ }).click();
  await page.getByRole('link', { name: /Robe Awa/ }).click();
  await page.getByRole('button', { name: 'Vendu : une pièce en moins, taille M' }).click();
  await toastDit(page, 'Vendu à 15 000 FCFA');
  await menu.getByRole('link', { name: 'Accueil' }).click();
  await expect(page.getByRole('link', { name: /pièces vendues/ })).toContainText('35 000 FCFA');
});
