import type { Page } from '@playwright/test';
import { avecEtat, expect, sansDebordement, test, vider } from './outils';

const cartes = (page: Page) => page.locator('main [data-carte]');
const carte = (page: Page, nom: string) => cartes(page).filter({ hasText: nom });

test('un article sans pièce reste dans la boutique et les promos, en dernier, avec « Sold out » à la place de la promo', async ({ page }) => {
  await avecEtat(page, (e) => vider(e, 'ex-rouge'));
  for (const adresse of ['/boutique', '/boutique?tri=nouveautes', '/boutique?tri=-prix', '/promos']) {
    await page.goto(adresse);
    await expect(cartes(page).last()).toContainText('Ensemble Sira rouge');
    await expect(cartes(page).first()).not.toContainText('Sold out');
  }
  const finie = carte(page, 'Sira rouge');
  await expect(finie).toContainText('Sold out');
  await expect(finie).not.toContainText('−20 %');
  expect(await finie.locator('img').first().evaluate((i) => getComputedStyle(i).filter)).toBe('grayscale(0.85)');
  await sansDebordement(page);
});

test('sa fiche dit « Sold out », barre les tailles et propose de prévenir', async ({ page }) => {
  await avecEtat(page, (e) => vider(e, 'ex-rouge'));
  await page.goto('/produit/ensemble-sira-rouge');
  const article = page.locator('main article');
  await expect(article.getByText('Sold out', { exact: true })).toBeVisible();
  await expect(article).not.toContainText('−20 %');
  const tailles = page.getByRole('group', { name: 'Taille' }).getByRole('button');
  await expect(tailles).not.toHaveCount(0);
  for (const taille of await tailles.all()) await expect(taille).toHaveCSS('text-decoration-line', 'line-through');
  const prevenir = page.getByRole('link', { name: 'Me prévenir de son retour' });
  await expect(prevenir).toBeInViewport({ ratio: 1 });
  expect((await prevenir.boundingBox())!.height).toBeGreaterThanOrEqual(52);
  const lien = `https://wa.me/221783655983?text=${encodeURIComponent('Bonjour, pouvez-vous me prévenir quand Ensemble Sira rouge revient ?')}`;
  await expect(prevenir).toHaveAttribute('href', lien);
  // Toucher une taille barrée ne ramène pas le bouton d'achat.
  await tailles.first().click();
  await expect(prevenir).toHaveAttribute('href', lien);
  await expect(page.locator('main [data-achat]').getByRole('button')).toHaveCount(0);
  await sansDebordement(page);
});

test('l’accueil ne le montre ni dans les promos, ni dans les nouveautés, ni « À porter à deux »', async ({ page }) => {
  await avecEtat(page, (e) => vider(e, 'ex-rouge'));
  await page.goto('/');
  await expect(page.getByRole('list', { name: 'Articles en promo' }).getByRole('link')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'À porter à deux' })).toBeAttached();
  await expect(cartes(page)).toHaveCount(4);
  await expect(page.locator('main')).not.toContainText('Ensemble Sira rouge');
  await expect(page.locator('main')).not.toContainText('Sold out');
});

test('tout est vendu : l’accueil le dit, sans section vide', async ({ page }) => {
  await avecEtat(page, (e) => e.produits.forEach((p) => vider(e, p.id)));
  await page.goto('/');
  await expect(page.getByText('Tout est vendu pour le moment.')).toBeAttached();
  await expect(page.getByRole('heading', { name: 'En promo' })).toHaveCount(0);
});

test('du stock revient : l’article redevient achetable tout seul', async ({ page }) => {
  await avecEtat(page, (e) => vider(e, 'ex-jaune'));
  await page.goto('/produit/ensemble-mame-jaune');
  await expect(page.getByRole('link', { name: 'Me prévenir de son retour' })).toBeVisible();
  await page.evaluate(() => {
    const e = JSON.parse(localStorage.getItem('gc-exemple')!) as { produits: { id: string; variantes: { stock: number }[] }[] };
    e.produits.find((p) => p.id === 'ex-jaune')!.variantes[0]!.stock = 1;
    localStorage.setItem('gc-exemple', JSON.stringify(e));
  });
  await page.reload();
  await page.getByRole('button', { name: 'Ajouter au panier' }).click();
  await expect(page.getByTestId('nombre').filter({ visible: true })).toHaveText('1');
  await expect(page.locator('main article')).not.toContainText('Sold out');
});

test('la photo de la fiche part du haut : la tête n’est jamais coupée', async ({ page }) => {
  for (const slug of ['robe-awa-leopard', 'ensemble-sira-rouge']) {
    await page.goto(`/produit/${slug}`);
    await expect(page.locator('[data-photo-fiche]')).toHaveCSS('object-position', '50% 0%');
  }
});
