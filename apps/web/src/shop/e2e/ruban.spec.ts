import type { Page } from '@playwright/test';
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

/** Les textes que le ruban touche. Une section à fond plein le cache : seuls comptent les textes posés sur le même fond que lui. */
const textesTouches = (page: Page) => page.locator(decalage).evaluate((element) => {
  const trace = element as SVGPathElement;
  const { left, top } = trace.ownerSVGElement!.getBoundingClientRect();
  const marge = parseFloat(trace.getAttribute('stroke-width')!) / 2 + 3;
  const points: [number, number][] = [];
  for (let d = 0; d <= trace.getTotalLength(); d += 2) { const p = trace.getPointAtLength(d); points.push([p.x + left, p.y + top]); }
  const cache = (e: Element | null): boolean => !!e && e !== trace.ownerSVGElement!.parentElement && (getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)' || cache(e.parentElement));
  const touches: string[] = [];
  const textes = document.createTreeWalker(trace.ownerSVGElement!.parentElement!, NodeFilter.SHOW_TEXT);
  let vus = 0;
  while (textes.nextNode()) {
    const n = textes.currentNode;
    if (!n.textContent!.trim() || n.parentElement!.closest('svg, [data-bande], .sr-only') || cache(n.parentElement)) continue;
    vus++;
    const mots = document.createRange();
    mots.selectNodeContents(n);
    if ([...mots.getClientRects()].some((r) => r.width > 1 && points.some(([x, y]) => x > r.left - marge && x < r.right + marge && y > r.top - marge && y < r.bottom + marge))) touches.push(n.textContent!.trim());
  }
  return { vus, touches };
});

for (const largeur of [360, 390, 414, 485, 768]) for (const [cas, changer] of [['avec des articles', () => {}], ['boutique vide', (e) => { e.produits = []; e.reglages.accueil.aDeux.duos = []; }]] as [string, Parameters<typeof avecEtat>[1]][]) {
  test(`le ruban ne touche aucun texte à ${largeur} px, ${cas}`, async ({ page }, essai) => {
    // Cinq largeurs déjà : une fois suffit, pas une par taille d'écran.
    test.skip(essai.project.name.includes('820') || essai.project.name.includes('1280'));
    await page.setViewportSize({ width: largeur, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await avecEtat(page, changer);
    await page.goto('/');
    await expect(page.locator('[data-noue]')).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready);
    // Le tracé est refait quand une photo ou la police arrive.
    await expect.poll(async () => (await textesTouches(page)).touches).toEqual([]);
    await page.waitForTimeout(600);
    const { vus, touches } = await textesTouches(page);
    expect(touches).toEqual([]);
    expect(vus).toBeGreaterThan(8);
    // Il tourne entre la dernière étape et le message, et finit derrière le nœud.
    const { bas, haut, fin } = await page.locator(decalage).evaluate((element) => {
      const t = element as SVGPathElement;
      const p = t.getPointAtLength(t.getTotalLength());
      return { bas: document.querySelector('[data-ruban=liste]')!.getBoundingClientRect().bottom, haut: document.querySelector('[data-ruban=fin]')!.getBoundingClientRect().top, fin: p.y + t.ownerSVGElement!.getBoundingClientRect().top };
    });
    expect(haut - bas).toBeGreaterThanOrEqual(80);
    expect(Math.abs(fin - haut)).toBeLessThan(12);
    await sansDebordement(page);
  });
}
