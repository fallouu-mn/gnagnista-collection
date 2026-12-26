import { avecEtat, expect, recouverts, surTelephone, test } from './outils';

const AVIS = ['Très belle robe, la taille est parfaite. 😍', 'Livrée le jour même, merci beaucoup !'].map((message, i) => ({ id: `avis-${i}`, nom: `Cliente numéro ${i + 1}`, message, commandeId: null, accord: true, publie: true }));

const PAGES = { vide: ['/', '/boutique', '/promos', '/a-propos', '/introuvable'], pleine: ['/', '/boutique', '/promos', '/produit/ensemble-sira-rouge', '/boutique?q=zzz'] };

for (const etat of ['vide', 'pleine'] as const) for (const adresse of PAGES[etat]) test(`boutique ${etat}, ${adresse} : aucun bouton flottant ne cache un texte, un prix ou un bouton`, async ({ page }) => {
  test.skip(surTelephone(page), 'Au téléphone, rien ne flotte.');
  // Sur ordinateur, la taille la plus courante.
  if (page.viewportSize()!.width >= 1280) await page.setViewportSize({ width: 1366, height: 768 });
  await avecEtat(page, (e) => { if (etat === 'vide') { e.produits = []; e.reglages.accueil.aDeux.duos = []; } else e.avis = AVIS; });
  await page.goto(adresse);
  await expect(page.locator('footer')).toBeAttached();
  await page.waitForTimeout(1200);
  for (let haut = 0, fin = false; !fin; haut += 310) {
    fin = await page.evaluate((y) => { scrollTo({ top: y, behavior: 'instant' }); return y >= document.documentElement.scrollHeight - innerHeight; }, haut);
    // Le temps de se ranger : un quart de seconde, davantage sur un PC chargé.
    await page.waitForTimeout(230);
    await expect.poll(() => recouverts(page), { message: `${adresse} à ${haut} px`, intervals: [120, 120, 200], timeout: 1500 }).toEqual([]);
  }
});

test('Promos vide : le bouton Musique se range en rond au lieu de cacher « Voir la boutique », puis reprend sa forme', async ({ page }) => {
  test.skip(page.viewportSize()!.width < 1280, 'Sur ordinateur.');
  await page.setViewportSize({ width: 1366, height: 768 });
  await avecEtat(page, (e) => { e.produits = []; });
  await page.goto('/promos');
  const musique = page.getByRole('button', { name: 'Musique', exact: true });
  const lien = page.locator('main').getByRole('link', { name: 'Voir la boutique' });
  await expect(musique).toHaveAttribute('data-flottant', 'rond');
  await page.waitForTimeout(500);
  const [m, l] = [(await musique.boundingBox())!, (await lien.boundingBox())!];
  expect(m.y).toBeLessThan(l.y + l.height + 20);
  expect(m.x + m.width).toBeLessThanOrEqual(l.x);
  expect(m.width).toBe(44);
  // Il marche toujours, et son nom se lit toujours.
  await musique.click();
  await expect(musique).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.wheel(0, 130);
  await expect(musique).toHaveAttribute('data-flottant', 'large');
});

test('au téléphone, rien ne flotte : Musique est dans l’en-tête, WhatsApp dans la barre du bas', async ({ page }) => {
  test.skip(!surTelephone(page), 'Au téléphone seulement.');
  await page.goto('/');
  const m = (await page.getByRole('button', { name: 'Musique', exact: true }).boundingBox())!;
  expect(m.y + m.height).toBeLessThanOrEqual(56);
  await expect(page.locator('a[data-flottant]')).toBeHidden();
  await expect(page.getByRole('navigation', { name: 'Navigation' }).getByRole('link', { name: 'WhatsApp' })).toBeVisible();
});
