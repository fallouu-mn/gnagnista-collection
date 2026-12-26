import type { Page } from '@playwright/test';
import { avecEtat, bouge, expect, menu, sansDebordement, surTelephone, test, vider } from './outils';

/** Le rideau dure 1,8 s. Un PC occupé peut le ralentir. */
const LEVEE = { timeout: 10_000 };
/** 1,85 s sur un PC libre, jusqu'à 2,4 s quand il est chargé. S'il attendait la boutique ou un toucher, ce serait bien plus. */
const FIN_DU_RIDEAU = 2600;

test.describe('première visite', () => {
  test.use({ ouverture: true });

  test('le rideau se joue à chaque vrai chargement de l’accueil, jamais ailleurs', async ({ page }) => {
    await page.addInitScript(() => {
      Object.assign(window, { rideaux: 0 });
      new MutationObserver((m) => { for (const x of m) for (const n of x.addedNodes) if ((n as Element).id === 'rideau') (window as unknown as { rideaux: number }).rideaux++; }).observe(document, { childList: true, subtree: true });
    });
    const poses = () => page.evaluate(() => (window as unknown as { rideaux: number }).rideaux);
    const rideau = page.getByTestId('rideau');
    await page.goto('/');
    for (const chargement of ['première ouverture', 'actualisation']) {
      expect(await poses(), chargement).toBe(1);
      await expect(rideau).toHaveCount(0, LEVEE);
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
      await expect(page.getByRole('link', { name: 'Voir la collection' })).toBeInViewport();
      if (chargement === 'première ouverture') await page.reload();
    }
    // D'une page du site à l'accueil, puis au retour sur l'onglet : rien.
    await menu(page).getByRole('link', { name: 'Boutique' }).click();
    await expect(page).toHaveURL('/boutique');
    await menu(page).getByRole('link', { name: 'Accueil' }).click();
    await expect(page.getByRole('link', { name: 'Voir la collection' })).toBeVisible();
    await page.evaluate(() => { for (const h of [true, false]) { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); } });
    expect(await poses()).toBe(1);
    // Une autre page chargée en premier n'en a pas, et l'accueil ouvert ensuite non plus.
    await page.goto('/boutique');
    await menu(page).getByRole('link', { name: 'Accueil' }).click();
    await expect(page.getByRole('link', { name: 'Voir la collection' })).toBeVisible();
    expect(await poses()).toBe(0);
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
    expect(await duree()).toBeLessThan(FIN_DU_RIDEAU);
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

  // Ouvert par son adresse ou depuis une page du site, l'accueil n'a pas la même clé de place.
  for (const depuis of ['son adresse', 'la boutique']) test(`en bas de l’accueil ouvert depuis ${depuis}, actualiser rejoue le rideau tout en haut, sur les vidéos`, async ({ page }) => {
    // La place à chaque image, du rideau posé jusqu'après son départ.
    await page.addInitScript(() => {
      const places: number[] = [];
      Object.assign(window, { places });
      const suivre = () => { places.push(Math.round(scrollY)); requestAnimationFrame(suivre); };
      requestAnimationFrame(suivre);
    });
    if (depuis === 'la boutique') {
      await page.goto('/boutique');
      await menu(page).getByRole('link', { name: 'Accueil' }).click();
    } else {
      await page.goto('/');
      await expect(page.getByTestId('rideau')).toHaveCount(0, LEVEE);
    }
    await expect(page.getByText('Un exemple de message')).toBeAttached();
    await expect(page.getByTestId('transition')).toBeEmpty();
    await page.evaluate(() => { scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }); });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1500);
    await page.reload();
    await expect(page.getByTestId('rideau')).toBeAttached();
    await expect(page.getByTestId('rideau')).toHaveCount(0, LEVEE);
    await expect(page.getByText('Un exemple de message')).toBeAttached();
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => Math.max(...(window as unknown as { places: number[] }).places))).toBe(0);
    await expect(page.getByRole('link', { name: 'Voir la collection' })).toBeInViewport();
  });

  for (const vers of ['une fiche', 'la boutique']) for (const actualisee of [false, true]) test(`le bouton Retour rend sa place à la cliente, depuis ${vers}${actualisee ? ' actualisée' : ''}`, async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('rideau')).toHaveCount(0, LEVEE);
    await expect(page.getByText('Un exemple de message')).toBeAttached();
    await page.waitForTimeout(700);
    const place = () => page.evaluate(() => Math.round(scrollY));
    if (vers === 'une fiche') {
      const carte = page.locator('[data-ruban=debut] [data-carte]', { hasText: 'Robe Awa léopard' });
      await carte.evaluate((c) => { c.scrollIntoView({ block: 'center', behavior: 'instant' }); });
      await page.waitForTimeout(500);
    } else {
      // Tout en bas : au retour, la page doit d'abord retrouver sa hauteur.
      await page.evaluate(() => { scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }); });
      await page.waitForTimeout(500);
    }
    const avant = await place();
    expect(avant).toBeGreaterThan(300);
    if (vers === 'une fiche') await page.locator('[data-ruban=debut] [data-carte]', { hasText: 'Robe Awa léopard' }).click();
    else await menu(page).getByRole('link', { name: 'Boutique' }).click();
    await expect(page).toHaveURL(vers === 'une fiche' ? '/produit/robe-awa-leopard' : '/boutique');
    await expect.poll(place).toBe(0);
    if (actualisee) { await page.reload(); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await page.waitForTimeout(500); }
    await page.goBack();
    await expect(page).toHaveURL('/');
    await expect.poll(async () => Math.abs(await place() - avant)).toBeLessThanOrEqual(3);
    // Toujours là une fois tout posé, et le rideau ne s'est pas rejoué.
    await expect(page.getByTestId('rideau')).toHaveCount(0);
    await page.waitForTimeout(1500);
    expect(Math.abs(await place() - avant)).toBeLessThanOrEqual(3);
    // Un geste de la cliente, et la page la suit.
    await page.keyboard.press('Shift');
    await page.evaluate(() => { scrollTo({ top: 400, behavior: 'instant' }); });
    await page.waitForTimeout(300);
    expect(await place()).toBe(400);
  });

  test('un toucher ne coupe pas le rideau', async ({ page }) => {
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
    // Il va au bout de ses 1,8 seconde.
    expect(await duree()).toBeGreaterThan(1700);
    expect(await duree()).toBeLessThan(FIN_DU_RIDEAU);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
    await expect(page.getByTestId('rideau')).toHaveCount(0);
  });

  test('animations réduites : le rideau devient un fondu, les vidéos et la bande avancent quand même', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      const places: number[] = [];
      Object.assign(window, { places });
      new MutationObserver((_, o) => {
        const r = document.getElementById('rideau');
        if (!r) return;
        o.disconnect();
        const suivre = () => { if (r.isConnected) { places.push(Math.round(r.getBoundingClientRect().top)); requestAnimationFrame(suivre); } };
        suivre();
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto('/');
    await expect(page.getByTestId('rideau')).toHaveCount(0, LEVEE);
    // Il s'efface sur place : il n'est jamais monté.
    expect(new Set(await page.evaluate(() => (window as unknown as { places: number[] }).places))).toEqual(new Set([0]));
    await expect(page.getByRole('heading', { level: 1 }).getByText('vous habille')).toBeVisible();
    await expect.poll(() => bouge(page), { timeout: 15_000 }).toEqual({ videos: true, bande: true });
    await expect(page.getByRole('button', { name: 'Mettre les animations en pause' })).toBeVisible();
    // La vidéo suivante arrive.
    if (page.viewportSize()!.width < 1024) await expect(page.getByRole('link', { name: 'Voir la tenue de la vidéo 2' })).toBeVisible({ timeout: 12_000 });
  });
});

const ouverture = (page: Page) => page.getByRole('region', { name: 'Vidéos des collections' });
const relancer = (page: Page) => page.getByRole('button', { name: 'Relancer les animations' });
const mettreEnPause = (page: Page) => page.getByRole('button', { name: 'Mettre les animations en pause' });
const enMarche = (page: Page) => expect.poll(() => bouge(page), { timeout: 15_000 }).toEqual({ videos: true, bande: true });

test('le voile couvre l’écran pendant le changement de vidéo, puis se retire de l’autre côté', async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 1024, 'Sur ordinateur, les vidéos sont côte à côte.');
  await page.addInitScript(() => {
    const animer = Element.prototype.animate;
    Element.prototype.animate = function (...x) {
      const a = animer.apply(this, x);
      if (this.classList.contains('satin-voile')) { a.pause(); Object.assign(window, { passage: a, voile: this }); }
      return a;
    };
  });
  await page.goto('/');
  await page.waitForFunction(() => 'passage' in window, null, { timeout: 20_000 });
  const couvert = (ms: number) => page.evaluate((t) => {
    const { passage, voile } = window as unknown as { passage: Animation; voile: Element };
    passage.currentTime = t;
    const r = voile.getBoundingClientRect();
    return Math.round((Math.max(0, Math.min(innerWidth, r.right) - Math.max(0, r.left)) / innerWidth) * 100);
  }, ms);
  expect(await couvert(0)).toBe(0);
  // La vidéo change à 416 ms : un téléphone lent a encore 120 ms de marge.
  for (const ms of [410, 416, 470, 535]) expect(await couvert(ms), `${ms} ms`).toBe(100);
  expect(await couvert(890)).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { voile: Element }).voile.getBoundingClientRect().left > 0)).toBe(true);
});

test('le bouton pause arrête les vidéos et la bande, et le choix tient d’une page à l’autre', async ({ page }) => {
  await page.goto('/');
  await enMarche(page);
  await mettreEnPause(page).click();
  await expect(relancer(page)).toBeVisible();
  await expect.poll(() => bouge(page)).toEqual({ videos: false, bande: false });
  // Un toucher ailleurs, ou un retour sur l'onglet, ne relance rien.
  await page.evaluate(() => { document.body.click(); document.dispatchEvent(new Event('visibilitychange')); });
  expect(await bouge(page)).toEqual({ videos: false, bande: false });
  await menu(page).getByRole('link', { name: 'Boutique' }).click();
  await expect(page).toHaveURL('/boutique');
  await menu(page).getByRole('link', { name: 'Accueil' }).click();
  await expect(relancer(page)).toBeVisible();
  expect(await bouge(page)).toEqual({ videos: false, bande: false });
  await relancer(page).click();
  await enMarche(page);
});

test('lecture refusée : l’image reste, la suivante arrive, et le premier toucher relance', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { refuse: true });
    const lire = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { return (window as unknown as { refuse: boolean }).refuse ? Promise.reject(new DOMException('refusé', 'NotAllowedError')) : lire.call(this); };
  });
  await page.goto('/');
  await expect(relancer(page)).toBeVisible({ timeout: 15_000 });
  expect((await bouge(page)).bande).toBe(true);
  await expect.poll(() => ouverture(page).locator('img').first().evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  if (page.viewportSize()!.width < 1024) {
    await expect(page.getByRole('link', { name: 'Voir la tenue de la vidéo 2' })).toBeVisible({ timeout: 12_000 });
    await expect.poll(() => ouverture(page).locator('img').nth(1).evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  await page.evaluate(() => { Object.assign(window, { refuse: false }); });
  await page.getByRole('heading', { level: 1 }).dispatchEvent('click');
  await expect(mettreEnPause(page)).toBeVisible();
  await enMarche(page);
});

test('une vidéo arrêtée par le téléphone repart seule ; s’il insiste, le bouton le dit et la relance', async ({ page }) => {
  await page.addInitScript(() => { Object.assign(window, { insiste: false }); document.addEventListener('playing', (e) => { if ((window as unknown as { insiste: boolean }).insiste) (e.target as HTMLVideoElement).pause(); }, true); });
  await page.goto('/');
  await enMarche(page);
  const arreter = () => ouverture(page).locator('video').evaluateAll((v) => v.forEach((x) => (x as HTMLVideoElement).pause()));
  await arreter();
  await expect(mettreEnPause(page)).toBeVisible();
  await enMarche(page);
  await page.evaluate(() => { Object.assign(window, { insiste: true }); });
  await arreter();
  await page.waitForTimeout(2500);
  await expect(relancer(page)).toBeVisible();
  // D'un seul coup : une vidéo repart aussi seule, et le bouton changerait avant le toucher.
  await relancer(page).evaluate((bouton) => { Object.assign(window, { insiste: false }); (bouton as HTMLElement).click(); });
  await expect(mettreEnPause(page)).toBeVisible();
  await enMarche(page);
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

const section = (page: Page) => page.locator('section', { has: page.getByRole('heading', { name: 'À porter à deux' }) });

test('le duo change, et ses points mènent aux fiches', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Jaune et cacao' }).click();
  await expect(page.getByRole('link', { name: 'Voir Ensemble Sira rouge' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Voir Ensemble Mame cacao' }).click();
  await expect(page).toHaveURL('/produit/ensemble-mame-cacao');
});

test('au changement de duo, la photo quittée reste dessous : jamais de cadre vide', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Jaune et cacao' }).scrollIntoViewIfNeeded();
  await page.addStyleTag({ content: '.entre-droite { animation-play-state: paused !important; animation-delay: -150ms !important }' });
  // Les photos des deux duos sont déjà là avant le premier toucher.
  await expect.poll(() => page.locator('img[alt$="portés ensemble"]').evaluateAll((l) => l.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const coupe = (alt: RegExp) => page.locator('img[alt$="portés ensemble"]').and(page.getByAltText(alt)).evaluate((i) => getComputedStyle(i.parentElement!.parentElement!).clipPath);
  for (const [vers, quitte, arrive] of [['Jaune et cacao', /Sira/, /Mame/], ['Rouge et marine', /Mame/, /Sira/]] as const) {
    await page.getByRole('button', { name: vers }).click();
    expect(await coupe(quitte)).toBe('none');
    expect(await coupe(arrive)).toMatch(/^inset\(0(px|%)? 0(px|%)? 0(px|%)? \d/);
  }
});

test('avec la photo des deux tenues, chaque bouton reste à la place choisie sur la photo', async ({ page }) => {
  await page.goto('/');
  const bouton = section(page).getByRole('link', { name: 'Voir Ensemble Sira marine' });
  await bouton.scrollIntoViewIfNeeded();
  await expect(bouton).toBeVisible();
  // La place du bouton, relue sur l'image telle qu'elle est coupée à l'écran : 70 % et 40 % de la photo entière.
  await expect.poll(() => bouton.evaluate((e) => {
    const i = e.parentElement!.querySelector('img')!;
    const [b, c] = [e.getBoundingClientRect(), i.getBoundingClientRect()];
    const k = Math.max(c.width / i.naturalWidth, c.height / i.naturalHeight);
    const [l, h] = [i.naturalWidth * k, i.naturalHeight * k];
    return [Math.round(((b.left + b.width / 2 - c.left - (c.width - l) / 2) / l) * 100), Math.round(((b.top + b.height / 2 - c.top - (c.height - h) * 0.2) / h) * 100)];
  })).toEqual([70, 40]);
  await sansDebordement(page);
});

test('sur ordinateur, le bouton WhatsApp ne cache aucun prix du duo', async ({ page }) => {
  test.skip(page.viewportSize()!.width < 1280, 'Le bouton flottant et les deux colonnes : écrans larges.');
  await page.goto('/');
  const prix = section(page).locator('ul').last().getByText(/FCFA/);
  const whatsapp = page.locator('a.fixed', { hasText: 'WhatsApp' });
  for (const largeur of [861, 1024, 1180, 1280, 1366, 1920]) {
    await page.setViewportSize({ width: largeur, height: 768 });
    await section(page).evaluate((s) => { s.scrollIntoView({ block: 'center', behavior: 'instant' }); });
    await expect(whatsapp).toBeVisible();
    const droites = await prix.evaluateAll((e) => e.map((x) => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect().right; }));
    expect(droites.length).toBeGreaterThan(1);
    expect(Math.max(...droites), `à ${largeur} px`).toBeLessThan((await whatsapp.boundingBox())!.x);
  }
});

test('sans photo du duo, les deux photos sont entières et côte à côte', async ({ page }) => {
  await avecEtat(page, (e) => { const a = e.reglages.accueil.aDeux; a.titre = 'Deux belles tenues pour deux grandes amies'; a.phrase = ''; a.duos = [{ ...a.duos[0]!, photo: null, points: null }]; });
  await page.goto('/');
  const partie = page.locator('section', { has: page.getByRole('heading', { name: 'Deux belles tenues pour deux grandes amies' }) });
  await expect(partie.getByText('Rouge et marine')).toBeVisible();
  const cadre = (await partie.boundingBox())!;
  const [rouge, marine] = [(await partie.getByRole('img', { name: 'Ensemble Sira rouge' }).boundingBox())!, (await partie.getByRole('img', { name: 'Ensemble Sira marine' }).boundingBox())!];
  for (const r of [rouge, marine]) {
    expect(r.width / r.height).toBeCloseTo(0.75, 1);
    expect(r.x).toBeGreaterThanOrEqual(cadre.x);
    expect(r.y).toBeGreaterThanOrEqual(cadre.y);
  }
  expect(marine.x).toBeGreaterThan(rouge.x + rouge.width);
  expect(marine.x + marine.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await sansDebordement(page);
  await partie.getByRole('link', { name: 'Voir Ensemble Sira marine' }).click();
  await expect(page).toHaveURL('/produit/ensemble-sira-marine');
});

for (const [cas, changer] of [
  ['si l’interrupteur est éteint', (e) => { e.reglages.accueil.aDeux.visible = false; }],
  ['sans duo, même avec « Compléter la tenue »', (e) => { e.reglages.accueil.aDeux.duos = []; }],
  ['si un article de chaque duo est vendu ou masqué', (e) => { vider(e, 'ex-marine'); e.produits.find((p) => p.id === 'ex-jaune')!.statut = 'MASQUE'; }],
] as [string, Parameters<typeof avecEtat>[1]][]) {
  test(`« À porter à deux » n’existe pas ${cas}`, async ({ page }) => {
    await avecEtat(page, changer);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Derrière la collection' })).toBeAttached();
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'À porter à deux' })).toHaveCount(0);
  });
}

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

test('sans vidéo choisie ni article, les trois vidéos du site s’affichent et mènent à la boutique', async ({ page }) => {
  await avecEtat(page, (e) => { e.produits = []; e.reglages.accueil.videos = []; e.reglages.accueil.aDeux.duos = []; });
  await page.goto('/');
  const ouverture = page.getByRole('region', { name: 'Vidéos des collections' });
  const adresses = (quoi: string) => ouverture.locator(quoi).evaluateAll((e) => e.map((x) => x.getAttribute('src')));
  await expect.poll(() => adresses('video')).toEqual(['/videos/v1.mp4', '/videos/v2.mp4', '/videos/v3.mp4']);
  await expect.poll(() => adresses('img')).toEqual(['/photos/p1.jpg', '/photos/p2.jpg', '/photos/p3.jpg']);
  await expect.poll(() => ouverture.locator('video').first().evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 15_000 }).toBeGreaterThan(0);
  expect(await ouverture.locator('a:has(video)').evaluateAll((a) => a.map((x) => x.getAttribute('href')))).toEqual(['/boutique', '/boutique', '/boutique']);
  await sansDebordement(page);
  // Celle qui se montre à cet instant : sur téléphone et tablette, les trois se relaient.
  await ouverture.click({ position: { x: 60, y: 200 } });
  await expect(page).toHaveURL('/boutique');
});

/** Un seul article neuf, en promo, et les vidéos choisies par la vendeuse pour le haut de la page. */
const unePromo = (page: Page, promoFin: string | null) => avecEtat(page, (e) => {
  const [neuf] = e.produits;
  e.produits = [{ ...neuf!, id: 'neuf', slug: 'robe-neuve', nom: 'Robe neuve', prix: 15000, prixPromo: 12000, promoFin }];
  e.reglages.accueil.videos = [{ id: '/videos/v3.mp4', affiche: '/photos/p3.jpg', lien: null }, { id: '/videos/v1.mp4', affiche: '/photos/p1.jpg', lien: null }];
});
const enPromo = (page: Page) => page.locator('section', { has: page.getByRole('heading', { name: 'En promo' }) });

test('le décor des promos est toujours la 2e vidéo du site ; elle attend qu’on arrive, puis avance', async ({ page }) => {
  await unePromo(page, new Date(Date.now() + (3 * 24 + 5) * 3_600_000 + 90_000).toISOString());
  await page.goto('/');
  const video = enPromo(page).locator('video');
  await expect(video).toHaveAttribute('src', '/videos/v2.mp4');
  expect(await video.evaluate((v: HTMLVideoElement) => [v.readyState, v.muted, v.loop])).toEqual([0, true, true]);
  await enPromo(page).evaluate((s) => { s.scrollIntoView({ block: 'center', behavior: 'instant' }); });
  const temps = () => video.evaluate((v: HTMLVideoElement) => v.currentTime);
  await expect.poll(temps, { timeout: 10_000 }).toBeGreaterThan(0.3);
  const avant = await temps();
  await expect.poll(temps).toBeGreaterThan(avant + 0.3);
  await expect(page.getByRole('timer', { name: /^Fin dans 3 jours, 5 heures et [01] minutes?$/ })).toBeVisible();
});

test('promo sans date et lecture refusée : pas de compte à rebours, et l’image reste derrière', async ({ page }) => {
  await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('refusé', 'NotAllowedError')); });
  await unePromo(page, null);
  await page.goto('/');
  await enPromo(page).evaluate((s) => { s.scrollIntoView({ block: 'center', behavior: 'instant' }); });
  const image = enPromo(page).locator('img[src="/photos/p2.jpg"]');
  await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  const [i, s] = [(await image.boundingBox())!, (await enPromo(page).boundingBox())!];
  expect(i.width).toBeGreaterThanOrEqual(s.width);
  expect(i.height).toBeGreaterThanOrEqual(s.height);
  await expect(page.getByRole('timer')).toHaveCount(0);
  // Pas de trou : le titre est seul sur sa ligne.
  const titre = page.getByRole('heading', { name: 'En promo' });
  expect(await titre.evaluate((h) => h.parentElement!.getBoundingClientRect().height - h.getBoundingClientRect().height)).toBeLessThanOrEqual(1);
});

test('sans promo ni avis, ces sections n’existent pas', async ({ page }) => {
  await avecEtat(page, (e) => { e.produits.forEach((p) => { p.prixPromo = null; p.promoFin = null; }); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Vient d’arriver' })).toBeAttached();
  await expect(page.getByRole('heading', { name: 'À porter à deux' })).toBeAttached();
  await expect(page.getByRole('heading', { name: 'En promo' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Elles en parlent' })).toHaveCount(0);
});

/** Des textes d'essai, longs comme ceux des clientes : 300 caractères, avec des emojis. */
const AVIS_LONG = `${'Texte d’essai assez long 😍 pour remplir la place d’un avis 👗✨. '.repeat(6).slice(0, 292)} fin 💃🏾`;
const avecAvis = (page: Page) => avecEtat(page, (e) => {
  e.avis = ['Cliente Une', 'Cliente au nom vraiment très long, pour essayer la place', 'Cliente Trois']
    .map((nom, i) => ({ id: `avis-${i}`, nom, message: i === 2 ? 'Court.' : AVIS_LONG, commandeId: null, accord: true, publie: true }));
});
const rangeeAvis = (page: Page) => page.getByRole('group', { name: 'Avis des clientes' });
const avisVu = (page: Page) => rangeeAvis(page).evaluate((e) => Math.round(e.scrollLeft / e.clientWidth));

test('un avis reste 7 secondes, attend sous le doigt ou la souris, et s’arrête au bouton', async ({ page }) => {
  test.setTimeout(60_000);
  await avecAvis(page);
  await page.goto('/');
  const avis = rangeeAvis(page);
  await avis.scrollIntoViewIfNeeded();
  const souris = await page.evaluate(() => matchMedia('(hover: hover)').matches);
  if (souris) await avis.hover(); else await avis.dispatchEvent('touchstart');
  await page.waitForTimeout(8500);
  expect(await avisVu(page)).toBe(0);
  if (souris) await page.mouse.move(5, 5); else await avis.dispatchEvent('touchend');
  await page.waitForTimeout(5500);
  expect(await avisVu(page)).toBe(0);
  await expect.poll(() => avisVu(page), { timeout: 6000 }).toBe(1);
  await page.getByRole('button', { name: 'Mettre le défilement en pause' }).click();
  await expect(page.getByRole('button', { name: 'Relancer le défilement' })).toBeVisible();
});

test('un avis de 300 caractères avec des emojis s’affiche en entier', async ({ page }) => {
  expect(AVIS_LONG.length).toBeGreaterThanOrEqual(298);
  await avecAvis(page);
  await page.goto('/');
  const avis = rangeeAvis(page);
  await avis.scrollIntoViewIfNeeded();
  await expect(avis.locator('blockquote').first()).toHaveText(AVIS_LONG);
  const mesure = await avis.evaluate((r) => ({
    coupe: [r, ...r.querySelectorAll('figure, blockquote, figcaption')].some((e) => e.scrollHeight > e.clientHeight + 1 || (e !== r && e.scrollWidth > e.clientWidth + 1)),
    tailles: [...r.querySelectorAll('blockquote')].map((b) => parseFloat(getComputedStyle(b).fontSize)),
  }));
  expect(mesure.coupe).toBe(false);
  const largeur = page.viewportSize()!.width;
  for (const taille of mesure.tailles) {
    if (largeur === 390) expect(taille).toBe(28);
    else if (largeur >= 1280) expect(taille).toBe(44);
    else { expect(taille).toBeGreaterThan(28); expect(taille).toBeLessThan(44); }
  }
  await sansDebordement(page);
});

test('avec 8 nouveautés ou plus, la grille reste pleine', async ({ page }) => {
  await avecEtat(page, (e) => {
    const modele = e.produits[1]!;
    e.produits.push(...Array.from({ length: 6 }, (_, i) => ({ ...structuredClone(modele), id: `plus-${i}`, slug: `plus-${i}`, nom: `Robe ${i}` })));
  });
  await page.goto('/');
  await expect(page.locator('[data-ruban=debut] [data-carte]')).toHaveCount(8);
  await expect(page.getByRole('link', { name: 'Voir toute la collection' })).toBeAttached();
  await sansDebordement(page);
});

test('une vidéo illisible chez Cloudinary laisse la place au fichier du site', async ({ page }) => {
  const secours: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.mp4?secours')) secours.push(new URL(r.url()).pathname); });
  await page.route('**/videos/*.mp4', (r) => r.fulfill({ contentType: 'video/mp4', body: 'illisible' }));
  await page.goto('/');
  await expect.poll(() => page.locator('video').first().evaluate((v) => (v as HTMLVideoElement).currentTime), { timeout: 15_000 }).toBeGreaterThan(0);
  expect(secours).toContain('/videos/v1.mp4');
});

test('boutique vide : l’exemple de message, le nœud et le ruban sont là, et le bouton WhatsApp aussi sur ordinateur', async ({ page }, essai) => {
  // Ordinateur : la taille la plus courante.
  if (page.viewportSize()!.width >= 1280) await page.setViewportSize({ width: 1366, height: 768 });
  await avecEtat(page, (e) => { e.produits = []; e.reglages.accueil.aDeux.duos = []; });
  await page.goto('/');
  const whatsapp = page.locator('a.fixed', { hasText: 'WhatsApp' });
  if (surTelephone(page)) await expect(whatsapp).toBeHidden();
  else {
    // Dès l'arrivée, sans défiler, et sans rien cacher.
    await expect(whatsapp).toBeInViewport({ ratio: 1 });
    const w = (await whatsapp.boundingBox())!;
    for (const b of [page.getByRole('link', { name: 'Voir la collection' }), page.getByRole('link', { name: 'Les promos' }), page.getByRole('button', { name: /les animations/ })]) {
      const c = (await b.boundingBox())!;
      expect(c.x + c.width <= w.x || c.y + c.height <= w.y).toBe(true);
    }
  }
  await expect(page.getByText('Les premiers articles arrivent bientôt.')).toBeAttached();
  for (const absent of ['En promo', 'À porter à deux', 'Elles en parlent']) await expect(page.getByRole('heading', { name: absent })).toHaveCount(0);

  // Une vraie carte de message, sans lien vers un article.
  const carte = page.locator('figure', { hasText: 'Un exemple de message, prêt à envoyer.' });
  for (const texte of ['Commande GNA-0042', '1. Robe Awa léopard, taille M', '1 x 15 000 = 15 000 FCFA', 'Téléphone : +221 77 123 45 67', 'Livraison à : Mermoz']) await expect(carte).toContainText(texte);
  await expect(carte).not.toContainText('/produit/');

  // Le ruban n'est pas encore dessiné, puis il avance avec le défilement et finit en nœud.
  const reste = () => page.locator('svg:has(#satin-ruban) > path').evaluate((p) => parseFloat((p as SVGPathElement).style.strokeDashoffset) / parseFloat((p as SVGPathElement).style.strokeDasharray));
  await expect.poll(reste).toBe(1);
  await page.getByText('Vient d’arriver').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 500);
  await expect.poll(reste).toBeLessThan(0.98);
  await carte.evaluate((c) => { c.scrollIntoView({ block: 'center', behavior: 'instant' }); });
  await expect(page.locator('[data-noue]')).toHaveCount(1);
  await expect.poll(() => page.locator('.noeud').evaluate((n) => n.getBoundingClientRect().width)).toBeGreaterThan(100);

  // La carte est entière : à droite des étapes sur ordinateur, dessous sur téléphone.
  const [c, etapes, bulle] = [(await carte.boundingBox())!, (await page.locator('[data-ruban=etapes] ol').boundingBox())!, (await carte.locator('.bg-bulle').boundingBox())!];
  if (page.viewportSize()!.width >= 861) expect(c.x).toBeGreaterThanOrEqual(etapes.x + etapes.width);
  else expect(c.y).toBeGreaterThanOrEqual(etapes.y + etapes.height);
  expect(c.x).toBeGreaterThanOrEqual(0);
  expect(c.x + c.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(bulle.x).toBeGreaterThan(c.x);
  expect(bulle.x + bulle.width).toBeLessThan(c.x + c.width);
  expect(await carte.locator('.bg-bulle').evaluate((b) => b.scrollWidth - b.clientWidth)).toBeLessThanOrEqual(0);
  await sansDebordement(page);
  await page.waitForTimeout(800);
  await essai.attach('boutique-vide', { body: await page.screenshot(), contentType: 'image/png' });
});

const nouveautes = (page: Page) => page.locator('[data-ruban=debut]');
/** De combien le petit rideau est monté : 0 fermé, 1 ouvert. */
const montee = (page: Page) => page.locator('.cabine').first().evaluate((li) => {
  const cadre = li.querySelector('a > span')!;
  return Math.min(1, Math.abs(new DOMMatrix(getComputedStyle(cadre, '::after').transform).f) / cadre.clientHeight);
});

test('le petit rideau attend la photo, monte une seule fois et ne se referme pas', async ({ page }) => {
  let livrer = () => {};
  const livraison = new Promise<void>((r) => { livrer = r; });
  await page.route('**/photos/rouge1.jpg', async (r) => { await livraison; await r.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  // « commit » n'attend rien : le chargement de la page compte ici.
  await expect(page.locator('.cabine').first()).toBeAttached({ timeout: 15_000 });
  await nouveautes(page).evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(900);
  expect(await montee(page)).toBe(0);
  livrer();
  await expect.poll(() => montee(page)).toBe(1);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(300);
  expect(await montee(page)).toBe(1);
});

test('une photo refusée ne bloque pas le rideau, et laisse un mot à sa place', async ({ page }) => {
  await page.route('**/photos/*', (r) => r.abort('internetdisconnected'));
  await page.goto('/');
  await expect(page.locator('.cabine').first()).toBeAttached();
  await nouveautes(page).evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  await expect.poll(() => montee(page)).toBe(1);
  await expect(nouveautes(page).getByText('Photo indisponible pour le moment').first()).toBeVisible();
});

for (const nombre of [1, 2, 3, 4, 5]) {
  test(`« Vient d’arriver » n’a pas de trou avec ${nombre} article${nombre > 1 ? 's' : ''}`, async ({ page }) => {
    await avecEtat(page, (e) => { e.produits = e.produits.slice(0, nombre); e.reglages.accueil.aDeux.duos = []; });
    await page.goto('/');
    await expect(nouveautes(page).locator('[data-carte]')).toHaveCount(nombre);
    const { plein, photo } = await nouveautes(page).locator('ul').evaluate((ul) => {
      const cases = [...ul.children].map((c) => c.getBoundingClientRect()).filter((b) => b.width);
      const g = ul.getBoundingClientRect();
      const { columnGap, rowGap } = getComputedStyle(ul);
      const [x, y] = [parseFloat(columnGap), parseFloat(rowGap)];
      // Chaque case compte avec son écart à droite et en bas : ensemble, elles couvrent toute la grille.
      const surface = cases.reduce((t, b) => t + (b.width + x) * (b.height + y), 0);
      const p = ul.querySelector('[data-carte] > span')!.getBoundingClientRect();
      return { plein: surface / ((g.width + x) * (g.height + y)), photo: p.width / p.height };
    });
    expect(plein).toBeGreaterThan(0.99);
    expect(photo).toBeGreaterThan(0.6);
    expect(photo).toBeLessThan(0.8);
    await sansDebordement(page);
  });
}

for (const cas of ['vides', 'remplies'] as const) {
  test(`catégories ${cas}, même au nom long : ni pastille ni photo coupée`, async ({ page }) => {
    await avecEtat(page, (e) => {
      if (cas === 'vides') { e.produits = []; e.reglages.accueil.aDeux.duos = []; }
      else e.categories.forEach((c) => { c.image = '/photos/awa1.jpg'; });
      e.categories[1]!.nom = 'Accessoires';
    });
    await page.goto('/');
    const lignes = page.getByRole('region', { name: 'Catégories' }).getByRole('link');
    await expect(lignes).toHaveCount(3);
    await expect(lignes.nth(1)).toContainText('Accessoires');
    const depasse = await lignes.evaluateAll((l) => l.map((a) => Math.round(a.lastElementChild!.getBoundingClientRect().right - a.getBoundingClientRect().right)));
    expect(depasse).toEqual([0, 0, 0]);
  });
}
