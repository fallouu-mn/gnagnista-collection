import { avecEtat, expect, menu, sansDebordement, test } from './outils';

const decalage = 'svg:has(#satin-ruban) > path';

test('le ruban se dessine en défilant et finit en nœud', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Un exemple de message')).toBeAttached();
  const reste = () => page.locator(decalage).evaluate((p) => parseFloat((p as SVGPathElement).style.strokeDashoffset) / parseFloat((p as SVGPathElement).style.strokeDasharray));
  await expect.poll(reste).toBe(1);
  await page.getByText('Vient d’arriver').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 700);
  await expect.poll(reste).toBeLessThan(0.98);
  expect(await reste()).toBeGreaterThan(0.1);
  await page.getByText('Un exemple de message').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 500);
  await expect(page.locator('[data-noue]')).toHaveCount(1);
  await expect.poll(() => page.locator('.noeud').evaluate((n) => n.getBoundingClientRect().width)).toBeGreaterThan(100);
  await sansDebordement(page);
});

test('le ruban défilant dit l’essentiel, et s’adapte aux réglages', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('img', { name: /^Gnagnista Collection\. Livraison partout dans le monde\. Retrait sur place à Thiaroye\./ })).toBeVisible();
  await avecEtat(page, (e) => { e.reglages.apropos.retrait = ''; e.reglages.apropos.zones = ''; });
  await page.goto('/');
  await expect(page.getByRole('img', { name: 'Gnagnista Collection. Wave et Orange Money. Commande sur WhatsApp.' })).toBeVisible();
  // Même court, le texte couvre toute la bande, à chaque instant d'un tour.
  const trous = await page.locator('[data-bande]').evaluate(async (bande) => {
    while (!bande.children.length) await new Promise((o) => { requestAnimationFrame(o); });
    const mouvements = [...bande.children].map((m) => m.getAnimations()[0]!);
    const duree = Number(mouvements[0]!.effect!.getTiming().duration);
    let pire = 0;
    for (let i = 0; i < 12; i++) {
      mouvements.forEach((m) => { m.pause(); m.currentTime = (duree * i) / 12; });
      const mots = [...bande.children].map((m) => m.getBoundingClientRect()).sort((a, b) => a.left - b.left);
      let droite = 0;
      for (const m of mots) { if (m.left > innerWidth) break; pire = Math.max(pire, m.left - droite); droite = Math.max(droite, m.right); }
      pire = Math.max(pire, innerWidth - droite);
    }
    return pire;
  });
  expect(trous).toBeLessThan(45);
});


test('animations réduites : le ruban qui suit la page est entier et ne bouge pas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('[data-noue]')).toHaveCount(1);
});

test('la bande défile à l’écran, image contre image, et le bouton pause l’arrête', async ({ page }) => {
  // Le mouvement se juge sur l'écran : une valeur peut changer sans que rien ne bouge. Les vidéos sont cachées, elles bougeraient aussi.
  await page.goto('/');
  await expect(page.locator('[data-bande] span').first()).toBeAttached();
  await page.addStyleTag({ content: '[aria-label="Vidéos des collections"] { visibility: hidden !important } [aria-label="Vidéos des collections"] [data-pause] { visibility: visible !important } [data-flottant] { visibility: hidden !important }' });
  const cadre = (await page.getByRole('img', { name: /^Gnagnista Collection\./ }).boundingBox())!;
  const prendre = () => page.screenshot({ clip: { x: 0, y: cadre.y + 60, width: page.viewportSize()!.width, height: 90 } });
  const avant = await prendre();
  await page.waitForTimeout(1000);
  expect((await prendre()).equals(avant)).toBe(false);
  await page.getByRole('button', { name: 'Mettre les animations en pause' }).click();
  await page.waitForTimeout(500);
  const arretee = await prendre();
  await page.waitForTimeout(1000);
  expect((await prendre()).equals(arretee)).toBe(true);
});

test('pendant le passage à une autre page, les mots de la bande restent à leur place', async ({ page }) => {
  await page.goto('/');
  const mots = page.locator('[data-bande] > *');
  await expect.poll(() => mots.evaluateAll((l) => new Set(l.map((m) => Math.round(m.getBoundingClientRect().left / 10))).size)).toBeGreaterThan(8);
  // La page quittée est une copie : on l'arrête au début du passage, puis on regarde ses mots.
  await page.evaluate(() => {
    const animer = Element.prototype.animate;
    Element.prototype.animate = function (...a) { const m = animer.apply(this, a); if (document.querySelectorAll('[data-bande]').length || this.querySelector('[data-bande]')) m.pause(); return m; };
  });
  await menu(page).getByRole('link', { name: 'Boutique' }).click();
  await expect(page).toHaveURL('/boutique');
  const places = await mots.evaluateAll((l) => new Set(l.map((m) => Math.round(m.getBoundingClientRect().left / 10))).size);
  expect(places).toBeGreaterThan(8);
});
