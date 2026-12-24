import { avecEtat, expect, sansDebordement, test } from './outils';

/** Le rideau dure 1,8 s. Un PC occupé peut le ralentir. */
const LEVEE = { timeout: 10_000 };

test.describe('première visite', () => {
  test.use({ ouverture: true });

  test('le rideau se lève tout seul, une seule fois par visite', async ({ page }) => {
    await page.goto('/');
    const rideau = page.getByTestId('rideau');
    await expect(rideau).toBeVisible();
    await expect(rideau).toHaveCount(0, LEVEE);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
    await expect(page.getByRole('link', { name: 'Voir la collection' })).toBeInViewport();
    await page.reload();
    await expect(page.getByRole('link', { name: 'Voir la collection' })).toBeVisible();
    await expect(rideau).toHaveCount(0);
  });

  test('le rideau est parti en 1,8 seconde, même si la boutique n’arrive pas', async ({ page }) => {
    // Le code du site ne vient jamais : le rideau se lève quand même.
    await page.route('**/assets/index-*.js', () => undefined);
    await page.addInitScript(() => {
      const temps: Record<string, number> = {};
      Object.assign(window, { temps });
      new MutationObserver(() => {
        const la = !!document.getElementById('rideau');
        if (la) temps.pose ??= performance.now();
        else if (temps.pose) temps.parti ??= performance.now();
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto('/', { waitUntil: 'commit' });
    const duree = () => page.evaluate(() => { const { pose, parti } = (window as unknown as { temps: { pose?: number; parti?: number } }).temps; return pose && parti ? parti - pose : 0; });
    await expect.poll(duree, LEVEE).toBeGreaterThan(1500);
    // 1,8 seconde, plus une petite marge pour le PC des tests.
    expect(await duree()).toBeLessThan(2100);
  });

  test('aucune vidéo ne part avant l’image principale, ni sous le rideau ; elles partent ensuite, une à la fois au téléphone et sur tablette', async ({ page }) => {
    // Une vidéo ne se télécharge qu'à la lecture : on note ce qui est prêt à chaque départ.
    await page.addInitScript(() => {
      const departs: boolean[] = [];
      Object.assign(window, { departs });
      const lire = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { departs.push(!document.getElementById('rideau') && [...document.querySelectorAll<HTMLImageElement>('[aria-label="Vidéos des collections"] img')].some((i) => i.complete && i.naturalWidth > 0)); return lire.call(this); };
    });
    const departs = () => page.evaluate(() => (window as unknown as { departs: boolean[] }).departs);
    await page.goto('/');
    await expect(page.getByTestId('rideau')).toHaveCount(0, LEVEE);
    await expect.poll(async () => (await departs()).length).toBeGreaterThan(0);
    expect(await departs()).not.toContain(false);
    expect(await page.locator('video').evaluateAll((v) => v.every((x) => (x as HTMLVideoElement).preload === 'none'))).toBe(true);
    const jouent = () => page.getByRole('region', { name: 'Vidéos des collections' }).locator('video').evaluateAll((v) => v.filter((x) => !(x as HTMLVideoElement).paused).length);
    await expect.poll(jouent).toBe(page.viewportSize()!.width < 1024 ? 1 : 3);
  });

  test('un toucher lève le rideau sans attendre', async ({ page }) => {
    // Le toucher part de la page : Playwright attendrait que le rideau ne bouge plus, et il ne reste immobile que 1,1 seconde.
    await page.addInitScript(() => {
      const temps: Record<string, number> = {};
      Object.assign(window, { temps });
      new MutationObserver(() => {
        const rideau = document.getElementById('rideau');
        if (!rideau) { if (temps.pose) temps.parti ??= performance.now(); return; }
        if (temps.pose) return;
        temps.pose = performance.now();
        setTimeout(() => {
          const touche = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
          if (touche && rideau.contains(touche)) (touche as HTMLElement).click();
        }, 200);
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto('/');
    const duree = () => page.evaluate(() => { const { pose, parti } = (window as unknown as { temps: { pose?: number; parti?: number } }).temps; return pose && parti ? parti - pose : 0; });
    await expect.poll(duree, LEVEE).toBeGreaterThan(0);
    // Sans toucher, il part après 1,8 seconde.
    expect(await duree()).toBeLessThan(1600);
    expect(await page.evaluate(() => sessionStorage.getItem('gc-rideau'))).toBe('1');
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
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
  if (page.viewportSize()!.width < 1024) {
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
  await page.getByRole('button', { name: 'Ensemble Mame jaune' }).click();
  await expect(page.getByRole('link', { name: 'Voir Ensemble Sira rouge' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Voir Ensemble Mame cacao' }).click();
  await expect(page).toHaveURL('/produit/ensemble-mame-cacao');
});

test('« À porter à deux » suit « Compléter la tenue » : sans articles reliés, ou s’ils sont épuisés, la section n’existe pas', async ({ page }) => {
  await avecEtat(page, (e) => { e.produits.forEach((p) => { p.lies = p.id === 'ex-awa' ? ['ex-marron'] : []; }); e.produits.find((p) => p.id === 'ex-marron')!.variantes.forEach((v) => { v.stock = 0; }); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Derrière la collection' })).toBeAttached();
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { name: 'À porter à deux' })).toHaveCount(0);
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
