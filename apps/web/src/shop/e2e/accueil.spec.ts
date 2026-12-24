import { avecEtat, expect, sansDebordement, surTelephone, test } from './outils';

test.describe('première visite', () => {
  test.use({ ouverture: true });

  test('le rideau se lève tout seul, une seule fois par visite', async ({ page }) => {
    await page.goto('/');
    const rideau = page.getByTestId('rideau');
    await expect(rideau).toBeVisible();
    await expect(rideau).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
    await expect(page.getByRole('link', { name: 'Voir la collection' })).toBeInViewport();
    await page.reload();
    await expect(page.getByRole('link', { name: 'Voir la collection' })).toBeVisible();
    await expect(rideau).toHaveCount(0);
  });

  test('sous le rideau, aucune vidéo ne se télécharge ; elle part quand il se lève', async ({ page }) => {
    const demandees: string[] = [];
    page.on('request', (r) => { if (r.url().endsWith('.mp4')) demandees.push(r.url()); });
    await page.goto('/');
    await expect(page.locator('section[aria-label="Vidéos des collections"] video').first()).toBeAttached();
    // Le logo se dessine pendant 1,9 s : on regarde avant la fin.
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => sessionStorage.getItem('gc-rideau'))).toBeNull();
    expect(demandees).toEqual([]);
    await page.getByTestId('rideau').click();
    await expect.poll(() => page.locator('section[aria-label="Vidéos des collections"] video').first().evaluate((v) => !(v as HTMLVideoElement).paused)).toBe(true);
  });

  test('un toucher lève le rideau sans attendre', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('rideau').click();
    expect(await page.evaluate(() => sessionStorage.getItem('gc-rideau'))).toBe('1');
    await expect(page.getByTestId('rideau')).toHaveCount(0);
  });

  test('animations réduites : pas de rideau, titre entier, vidéos à l’arrêt', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 }).getByText('vous habille')).toBeVisible();
    await expect(page.getByTestId('rideau')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Relancer les animations' })).toBeVisible();
    expect(await page.locator('video').evaluateAll((v) => v.every((x) => (x as HTMLVideoElement).paused))).toBe(true);
  });
});

test('les sections se suivent dans l’ordre, sans rien dépasser', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Gnagnista Collection. Entrez, on vous habille.' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['En promo', 'Vient d’arriver', 'À porter à deux', 'Derrière la collection', 'Choisissez, écrivez-nous']);
  await expect(page.getByRole('timer', { name: /^Fin dans \d+ jours?, \d+ heures? et \d+ minutes?$/ })).toBeAttached();
  await expect(page.getByRole('link', { name: 'Jupes Bientôt' })).toHaveAttribute('href', '/boutique?categorie=jupes');
  await expect(page.getByText('Un exemple de message')).toBeAttached();
  await sansDebordement(page);
});

test('les vidéos s’enchaînent : au doigt sur téléphone, au clic ensuite', async ({ page }) => {
  await page.goto('/');
  const cadre = page.getByRole('region', { name: 'Vidéos des collections' });
  await page.getByRole('button', { name: 'Mettre les animations en pause' }).click();
  await expect(page.getByRole('button', { name: 'Relancer les animations' })).toBeVisible();
  if (surTelephone(page)) {
    await expect(cadre.getByRole('link', { name: 'Voir la tenue de la vidéo 1' })).toBeVisible();
    await cadre.evaluate((e) => {
      const doigt = (x: number) => [new Touch({ identifier: 1, target: e, clientX: x, clientY: 300 })];
      e.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: doigt(300) }));
      e.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: doigt(120) }));
    });
    await expect(cadre.getByRole('link', { name: 'Voir la tenue de la vidéo 2' })).toBeVisible();
    await expect(cadre.getByRole('link', { name: 'Voir la tenue de la vidéo 1' })).toBeHidden();
  } else {
    // En haut du volet : le bas est occupé par le titre.
    const volet = cadre.getByRole('link', { name: 'Voir la tenue de la vidéo 3' });
    await volet.click({ position: { x: 60, y: 60 } });
    await expect(page).toHaveURL('/');
    await expect.poll(async () => (await volet.boundingBox())!.width).toBeGreaterThan(page.viewportSize()!.width * 0.4);
    await volet.click({ position: { x: 60, y: 60 } });
    await expect(page).toHaveURL('/produit/ensemble-mame-jaune');
  }
});

test('le duo change, et ses points mènent aux fiches', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Jaune et cacao' }).click();
  await expect(page.getByRole('link', { name: 'Voir Ensemble Sira rouge' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Voir Ensemble Mame cacao' }).click();
  await expect(page).toHaveURL('/produit/ensemble-mame-cacao');
});

test('une nouveauté s’ouvre, et au retour sa photo n’est plus derrière un rideau', async ({ page }) => {
  await page.goto('/');
  const carte = page.locator('[data-carte]', { hasText: 'Robe Awa léopard' });
  await carte.click();
  await expect(page).toHaveURL('/produit/robe-awa-leopard');
  await expect(page.getByRole('heading', { level: 1, name: 'Robe Awa léopard' })).toBeVisible();
  await page.goBack();
  await expect(carte).toBeInViewport();
  await expect(page.locator('.cabine')).toHaveCount(0);
});

test('sans promo ni avis, ces sections n’existent pas', async ({ page }) => {
  await avecEtat(page, (e) => { e.produits.forEach((p) => { p.prixPromo = null; p.promoFin = null; }); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Vient d’arriver' })).toBeAttached();
  await expect(page.getByRole('heading', { name: 'À porter à deux' })).toBeAttached();
  await expect(page.getByRole('heading', { name: 'En promo' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Elles en parlent' })).toHaveCount(0);
});

test('les avis publiés défilent tout seuls et s’arrêtent au bouton', async ({ page }) => {
  await avecEtat(page, (e) => {
    e.avis = [['a', 'Premier texte d’essai'], ['b', 'Deuxième texte d’essai']].map(([id, message]) => ({ id: id!, nom: `Cliente ${id}`, message: message!, commandeId: null, accord: true, publie: true }));
  });
  await page.goto('/');
  const avis = page.getByRole('group', { name: 'Avis des clientes' });
  await avis.scrollIntoViewIfNeeded();
  await expect.poll(() => avis.evaluate((e) => Math.round(e.scrollLeft / e.clientWidth)), { timeout: 8000 }).toBe(1);
  await page.getByRole('button', { name: 'Mettre le défilement en pause' }).click();
  await expect(page.getByRole('button', { name: 'Relancer le défilement' })).toBeVisible();
});

test('avec 8 nouveautés ou plus, la grille reste pleine', async ({ page }) => {
  await avecEtat(page, (e) => {
    const modele = e.produits[1]!;
    e.produits.push(...Array.from({ length: 6 }, (_, i) => ({ ...structuredClone(modele), id: `plus-${i}`, slug: `plus-${i}`, nom: `Robe ${i}` })));
  });
  await page.goto('/');
  await expect(page.locator('[data-ruban=grille] [data-carte]')).toHaveCount(8);
  await expect(page.getByRole('link', { name: 'Voir toute la collection' })).toBeAttached();
  await sansDebordement(page);
});
