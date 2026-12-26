import type { Page } from '@playwright/test';
import { avecEtat, expect, sansDebordement, surTelephone, test } from './outils';

const noms = (page: Page) => page.locator('main [data-carte] b');

test('les promos sortent d’abord, avec l’ancien prix', async ({ page }) => {
  await page.goto('/boutique');
  await expect(noms(page)).toHaveText(['Ensemble Sira rouge', 'Ensemble Mame jaune', 'Robe Awa léopard', 'Ensemble Sira marine', 'Ensemble Mame cacao']);
  const rouge = page.getByRole('link', { name: /Sira rouge/ });
  await expect(rouge).toContainText('−20 %');
  await expect(rouge).toContainText('20 000 FCFA');
  await expect(rouge.locator('s')).toContainText('25 000 FCFA');
  await expect(page.getByRole('link', { name: /Mame cacao/ })).toContainText('Plus que 2');
  await sansDebordement(page);
  await page.goto('/promos');
  await expect(noms(page)).toHaveText(['Ensemble Sira rouge', 'Ensemble Mame jaune']);
});

test('la recherche et la catégorie vont dans l’adresse, qui se partage', async ({ page }) => {
  await page.goto('/boutique');
  await page.getByRole('searchbox').pressSequentially('sira', { delay: 40 });
  await expect(noms(page)).toHaveText(['Ensemble Sira rouge', 'Ensemble Sira marine']);
  await expect(page).toHaveURL('/boutique?q=sira');
  await expect(page.getByRole('searchbox')).toHaveValue('sira');
  await page.reload();
  await expect(noms(page)).toHaveCount(2);
  await page.getByRole('searchbox').fill('');
  await page.getByRole('button', { name: 'Robes' }).click();
  await expect(noms(page)).toHaveText(['Robe Awa léopard']);
  await expect(page).toHaveURL('/boutique?categorie=robes');
  await expect(page.getByRole('button', { name: 'Robes' })).toHaveAttribute('aria-pressed', 'true');
});

test('au téléphone, les catégories tiennent sur une ligne qui glisse, et les articles commencent haut', async ({ page }) => {
  test.skip(!surTelephone(page), 'Au téléphone seulement');
  await page.goto('/boutique?categorie=jupes');
  const groupe = page.getByRole('group', { name: 'Catégories' });
  // La catégorie de l'adresse se voit, même au bout de la ligne.
  await expect(groupe.getByRole('button', { name: 'Jupes' })).toBeInViewport({ ratio: 0.9 });
  expect(new Set(await groupe.getByRole('button').evaluateAll((b) => b.map((x) => Math.round(x.getBoundingClientRect().top)))).size).toBe(1);
  await expect(page.getByRole('button', { name: 'Filtrer et trier' })).toBeInViewport({ ratio: 1 });
  await page.goto('/boutique');
  const carte = page.locator('main [data-carte]').first();
  await expect(carte).toBeVisible();
  expect((await carte.boundingBox())!.y).toBeLessThan(320);
  await sansDebordement(page);
});

test('une catégorie vide dit « Bientôt », une recherche sans résultat aide à repartir', async ({ page }) => {
  await page.goto('/boutique');
  const jupes = page.getByRole('button', { name: 'Jupes' });
  await expect(jupes).toContainText('Bientôt');
  await jupes.click();
  await expect(page.getByText('Les premiers articles de la catégorie Jupes arrivent bientôt.')).toBeVisible();
  await page.goto('/boutique?q=chaussure');
  await expect(page.getByText('Aucun article trouvé.')).toBeVisible();
  await expect(page.locator('main .dessin')).toBeVisible();
  await page.getByRole('button', { name: 'Voir tous les articles' }).click();
  await expect(noms(page)).toHaveCount(5);
  await expect(page.getByRole('searchbox')).toHaveValue('');
});

test('le panneau filtre par taille, couleur et prix, puis trie', async ({ page }) => {
  await page.goto('/boutique');
  await page.getByRole('button', { name: 'Filtrer et trier' }).click();
  const panneau = page.getByRole('dialog', { name: 'Filtrer et trier' });
  await panneau.getByRole('group', { name: 'Taille' }).getByRole('button', { name: 'XL', exact: true }).click();
  await panneau.getByRole('button', { name: 'Voir l’article' }).click();
  await expect(noms(page)).toHaveText(['Ensemble Sira marine']);
  await page.getByRole('button', { name: 'Filtrer et trier (1)' }).click();
  await panneau.getByRole('button', { name: 'Tout effacer' }).click();
  await panneau.getByLabel('À', { exact: true }).fill('20000');
  await panneau.getByRole('button', { name: 'Prix croissant' }).click();
  await panneau.getByRole('button', { name: 'Voir les 3 articles' }).click();
  await expect(page).toHaveURL('/boutique?prixMax=20000&tri=prix');
  await expect(noms(page)).toHaveText(['Robe Awa léopard', 'Ensemble Mame jaune', 'Ensemble Sira rouge']);
});

test('« Voir plus d’articles » ajoute la suite, et le retour la retrouve', async ({ page }) => {
  await avecEtat(page, (e) => { for (let i = 0; i < 30; i++) e.produits.push({ ...e.produits[1]!, id: `essai-${i}`, slug: `essai-${i}`, nom: `Robe essai ${i}` }); });
  await page.goto('/boutique');
  await expect(noms(page)).toHaveCount(24);
  await page.getByRole('button', { name: 'Voir plus d’articles' }).click();
  await expect(noms(page)).toHaveCount(35);
  await expect(page.getByRole('button', { name: 'Voir plus d’articles' })).toHaveCount(0);
  await page.reload();
  await expect(noms(page)).toHaveCount(35);
});

test('sans souris, une deuxième photo se dévoile seule, une à la fois', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Avec une souris, c’est le survol.');
  await page.goto('/boutique');
  await expect(page.locator('[data-vu]')).toHaveCount(1, { timeout: 6000 });
  // Elle est déjà là quand son tour vient : sinon le voile s'ouvre sur du vide.
  expect(await page.locator('[data-vu] img + img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  const premiere = await page.locator('[data-vu] b').textContent();
  await expect(page.locator('[data-vu] b')).not.toHaveText(premiere!, { timeout: 6000 });
  await expect(page.locator('[data-vu]')).toHaveCount(1);
});

test('avec les animations réduites, la photo ne change pas toute seule', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/boutique');
  await expect(noms(page)).toHaveCount(5);
  await page.waitForTimeout(2600);
  await expect(page.locator('[data-vu]')).toHaveCount(0);
});
