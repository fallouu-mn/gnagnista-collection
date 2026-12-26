import type { Page } from '@playwright/test';
import { avecEtat, expect, sansDebordement, surTelephone, test, vider, video } from './outils';

const JOUR = 86_400_000;
const lecteur = (page: Page) => page.getByRole('dialog', { name: 'Nouveautés en vidéo' });
const rangee = (page: Page, nom = 'Nouveautés en vidéo') => page.getByRole('list', { name: nom });
const film = (page: Page) => lecteur(page).locator('video');
const joue = (page: Page) => expect.poll(() => film(page).evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0)).toBe(true);
/** Attend la fin du mouvement : un clic en plein glissement le coupe, et l'écran revient à la vidéo d'avant. */
const glisser = (page: Page, de = 1) => lecteur(page).locator('video').evaluate(async (v, sens) => {
  const r = v.parentElement!;
  const but = Math.round(r.scrollTop / r.clientHeight + sens) * r.clientHeight;
  r.scrollTo({ top: but, behavior: 'smooth' });
  for (let i = 0; i < 40 && Math.abs(r.scrollTop - but) > 1; i++) await new Promise((f) => setTimeout(f, 50));
}, de);
const etat = <T>(page: Page, lire: (e: { videos: { id: string; vues: number }[] }) => T) => page.evaluate(() => JSON.parse(localStorage.getItem('gc-exemple')!) as { videos: { id: string; vues: number }[] }).then(lire);
const toast = (page: Page) => page.getByRole('status', { name: 'Messages' });
/** Une image pour comparer, seulement avec CAPTURES=1. */
const capture = async (page: Page, nom: string) => { if (process.env.CAPTURES) { await page.waitForTimeout(500); await page.screenshot({ path: `captures/boutique/videos-${nom}-${page.viewportSize()!.width}.png` }); } };
type Etat = Parameters<Parameters<typeof avecEtat>[1]>[0];
const promo = (e: Etat, id: string, prixPromo: number, fin = Date.now() + 2 * JOUR) => Object.assign(e.produits.find((p) => p.id === id)!, { prix: 20000, prixPromo, promoDebut: null, promoFin: new Date(fin).toISOString() });
const sansPromo = (e: Etat) => e.produits.forEach((p) => Object.assign(p, { prixPromo: null, promoDebut: null, promoFin: null }));

test('sans vidéo, la section n’existe pas, ni sur l’accueil ni dans Promos', async ({ page }) => {
  await avecEtat(page, (e) => { e.videos = [video(1, { publiee: false }), video(2, { prete: false })]; });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Choisissez, écrivez-nous' })).toBeAttached();
  await expect(page.getByRole('heading', { name: 'Nouveautés en vidéo' })).toHaveCount(0);
  await page.goto('/promos');
  await expect(page.locator('[data-carte]').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'En vidéo' })).toHaveCount(0);
});

test('les vignettes : images 9:16, la plus récente d’abord, aucune vidéo chargée avant le toucher', async ({ page }) => {
  const demandees: string[] = [];
  // Les vidéos de l'ouverture de l'accueil ont les mêmes fichiers : ici, une adresse à part.
  page.on('request', (r) => { if (r.url().includes('nouveaute=')) demandees.push(r.url()); });
  await avecEtat(page, (e) => { sansPromo(e); promo(e, 'ex-rouge', 15000); promo(e, 'ex-marine', 10000); e.videos = Array.from({ length: 12 }, (_, i) => video(i + 1, { titre: `Essai ${i + 1}`, url: `/videos/v1.mp4?nouveaute=${i}`, articles: i ? [] : ['ex-rouge', 'ex-marine'] })); });
  await page.goto('/');
  await rangee(page).scrollIntoViewIfNeeded();
  const liens = rangee(page).getByRole('link');
  await expect(liens).toHaveCount(10);
  await expect(liens.first()).toHaveAccessibleName('Voir la vidéo : Essai 1, −50 %');
  await expect(liens.nth(1)).toHaveAccessibleName('Voir la vidéo : Essai 2');
  const cadre = (await liens.first().locator('img').boundingBox())!;
  expect(cadre.width / cadre.height).toBeCloseTo(9 / 16, 1);
  // Juste après « Vient d'arriver ».
  const ordre = await page.locator('main h2').allTextContents();
  expect(ordre.findIndex((t) => /Nouveautés/.test(t))).toBe(ordre.findIndex((t) => /Vient/.test(t)) + 1);
  await sansDebordement(page);
  await capture(page, 'accueil');
  expect(demandees).toEqual([]);
  await liens.first().click();
  await joue(page);
  expect(new Set(demandees.map((u) => new URL(u).search))).toEqual(new Set(['?nouveaute=0']));
});

test('plein écran : glisser, son, pause, partage, et Retour', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await avecEtat(page, (e) => { e.videos = [1, 2, 3].map((n) => video(n, { titre: `Essai ${n}`, sonore: n !== 3 })); });
  await page.goto('/');
  await rangee(page).scrollIntoViewIfNeeded();
  const place = await page.evaluate(() => scrollY);
  await rangee(page).getByRole('link').first().click();
  await joue(page);
  await expect(page).toHaveURL(/\?video=video-1$/);
  expect(await film(page).evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);
  await capture(page, 'lecteur');

  const son = lecteur(page).getByRole('button', { name: 'Son' });
  await son.click();
  await expect(son).toHaveAttribute('aria-pressed', 'true');
  expect(await film(page).evaluate((v: HTMLVideoElement) => v.muted)).toBe(false);

  await glisser(page);
  await expect(page).toHaveURL(/\?video=video-2$/);
  await joue(page);
  // Le son choisi reste, d'une vidéo à l'autre.
  await expect.poll(() => film(page).evaluate((v: HTMLVideoElement) => [v.muted, v.getAttribute('src')])).toEqual([false, '/videos/v2.mp4']);
  await expect(lecteur(page).getByText('Essai 2')).toBeInViewport();
  await lecteur(page).getByRole('button', { name: 'Mettre la vidéo en pause' }).click();
  await expect.poll(() => film(page).evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await lecteur(page).getByRole('button', { name: 'Lire la vidéo' }).click();
  await joue(page);

  if (!surTelephone(page)) {
    await lecteur(page).getByRole('button', { name: 'Partager la vidéo' }).click();
    if (page.viewportSize()!.width >= 1024) {
      await expect(toast(page)).toContainText('Lien copié');
      expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('/video/video-2');
      await page.keyboard.press('ArrowDown');
      await expect(page).toHaveURL(/\?video=video-3$/);
      await expect(son).toHaveCount(0);
      await lecteur(page).getByRole('button', { name: 'Vidéo précédente' }).click();
      await expect(page).toHaveURL(/\?video=video-2$/);
    }
  }
  await page.goBack();
  await expect(lecteur(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  expect(Math.abs(await page.evaluate(() => scrollY) - place)).toBeLessThan(3);

  await rangee(page).getByRole('link').first().click();
  await lecteur(page).getByRole('button', { name: 'Fermer la vidéo' }).click();
  await expect(lecteur(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
});

test('tout se touche facilement dans le lecteur', async ({ page }) => {
  await avecEtat(page, (e) => { e.videos = [video(1, { articles: ['ex-awa', 'ex-rouge'] })]; });
  await page.goto('/video/video-1');
  await expect(lecteur(page)).toBeVisible();
  // Il s'ouvre en grandissant un peu : on mesure après.
  await lecteur(page).evaluate((e) => Promise.all(e.getAnimations().map((x) => x.finished)));
  const petits = await lecteur(page).locator('button, a').evaluateAll((l) => l.filter((e) => { const r = e.getBoundingClientRect(); return r.height > 1 && (r.height < 44 || r.width < 44); }).map((e) => e.getAttribute('aria-label') ?? e.textContent));
  expect(petits).toEqual([]);
  expect((await lecteur(page).getByRole('button', { name: /^Commander/ }).first().boundingBox())!.height).toBeGreaterThanOrEqual(52);
});

test('commander sous la vidéo : taille, panier, puis retour à la vidéo', async ({ page }) => {
  await avecEtat(page, (e) => { sansPromo(e); promo(e, 'ex-rouge', 16000); e.videos = [video(1, { articles: ['ex-rouge', 'ex-awa'] })]; });
  await page.goto('/video/video-1');
  await joue(page);
  const articles = lecteur(page).getByRole('list', { name: 'Articles de la vidéo' }).getByRole('listitem');
  await expect(articles).toHaveCount(2);
  await expect(articles.first()).toContainText('−20 %');
  await expect(articles.first()).toContainText(/16.000 FCFA/);
  await expect(articles.first()).toContainText(/au lieu de 20.000 FCFA/);
  await expect(articles.first()).toContainText(/Jusqu’au \d+/);
  // Chaque article garde son prix.
  await expect(articles.nth(1)).not.toContainText('%');
  await capture(page, 'promo');
  await lecteur(page).getByRole('button', { name: 'Commander Ensemble Sira rouge' }).click();
  const feuille = page.getByRole('dialog', { name: 'Ensemble Sira rouge' });
  await expect(feuille.getByRole('group', { name: 'Taille' })).toBeVisible();
  await expect.poll(() => film(page).evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await feuille.getByRole('button', { name: 'Choisissez une taille' }).click();
  await expect(feuille.getByText('Choisissez d’abord votre taille')).toBeVisible();
  await feuille.getByRole('button', { name: 'M', exact: true }).click();
  await capture(page, 'taille');
  await feuille.getByRole('button', { name: 'Ajouter au panier' }).click();
  await expect(feuille).toHaveCount(0);
  await expect(toast(page)).toContainText('est dans votre panier');
  await joue(page);
  await toast(page).getByRole('button', { name: 'Voir le panier' }).click();
  await expect(page.getByRole('dialog', { name: 'Votre panier' })).toContainText(/16.000 FCFA/);
  await page.keyboard.press('Escape');
  await expect(lecteur(page)).toBeVisible();
  await joue(page);
});

test('« Sold out », sans article, et le message WhatsApp', async ({ page }) => {
  await avecEtat(page, (e) => { vider(e, 'ex-awa'); e.videos = [video(1, { articles: ['ex-awa'] }), video(2, { titre: 'Tissu bleu' })]; });
  await page.goto('/video/video-1');
  await expect(lecteur(page).getByText('Sold out')).toBeVisible();
  await expect(lecteur(page).getByRole('button', { name: /Commander/ })).toHaveCount(0);
  await expect(lecteur(page).getByRole('link', { name: /Me prévenir/ })).toHaveAttribute('href', /wa\.me.*pr%C3%A9venir/);
  await glisser(page);
  const lien = lecteur(page).getByRole('link', { name: 'Demander sur WhatsApp' });
  await expect(lien).toBeVisible();
  const message = new URL((await lien.getAttribute('href'))!).searchParams.get('text')!;
  expect(message).toContain('*Tissu bleu*');
  expect(message).toContain('/video/video-2');
  await capture(page, 'sans-article');
});

test('la promo finit pendant qu’on regarde : tout revient au prix normal', async ({ page }) => {
  await avecEtat(page, (e) => { sansPromo(e); promo(e, 'ex-rouge', 10000, Date.now() + 9_000); e.videos = [video(1, { articles: ['ex-rouge'] }), video(2)]; });
  await page.goto('/promos');
  await rangee(page, 'Promos en vidéo').getByRole('link').click();
  await expect(lecteur(page).getByText('−50 %')).toBeVisible();
  // Seules les vidéos en promo se suivent ici.
  await expect(lecteur(page).getByRole('region')).toHaveCount(1);
  await expect(lecteur(page).getByText('−50 %')).toHaveCount(0, { timeout: 40_000 });
  await expect(lecteur(page).getByRole('listitem')).toContainText(/20.000 FCFA/);
  await expect(lecteur(page).getByRole('listitem')).not.toContainText('Jusqu’au');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'En vidéo' })).toHaveCount(0);
});

test('Promos : la rangée « En vidéo », sans les articles vendus', async ({ page }) => {
  await avecEtat(page, (e) => { sansPromo(e); promo(e, 'ex-rouge', 15000); promo(e, 'ex-marine', 10000); vider(e, 'ex-marine'); e.videos = [video(1, { articles: ['ex-marine'] }), video(2, { articles: ['ex-marine', 'ex-rouge'] }), video(3, { articles: ['ex-awa'] })]; });
  await page.goto('/promos');
  const liens = rangee(page, 'Promos en vidéo').getByRole('link');
  await expect(liens).toHaveCount(1);
  await expect(liens).toHaveAccessibleName(/−25 %$/);
  await liens.scrollIntoViewIfNeeded();
  await sansDebordement(page);
  await capture(page, 'promos');
});

test('le quota est presque fini : la vignette ouvre l’article, ou WhatsApp, et aucune vidéo ne se charge', async ({ page }) => {
  await avecEtat(page, (e) => { e.economie = true; e.videos = [video(1, { articles: ['ex-rouge'] }), video(2)]; });
  await page.goto('/');
  const liens = rangee(page).getByRole('link');
  await expect(liens.nth(1)).toHaveAttribute('href', /wa\.me/);
  await liens.first().click();
  await expect(page).toHaveURL(/\/produit\//);
  await page.goto('/video/video-1');
  await expect(lecteur(page).getByText('Vidéo indisponible pour le moment')).toBeVisible();
  await expect(film(page)).toHaveCount(0);
  await expect(lecteur(page).getByRole('button', { name: /^Commander/ })).toBeVisible();
});

test('une vue se compte une fois, et jamais si la cliente refuse le suivi', async ({ page }) => {
  await avecEtat(page, (e) => { e.videos = [video(1), video(2)]; });
  await page.goto('/video/video-1');
  await joue(page);
  await glisser(page);
  await expect(page).toHaveURL(/video-2/);
  await joue(page);
  await glisser(page, -1);
  await expect(page).toHaveURL(/video-1/);
  await joue(page);
  await expect.poll(() => etat(page, (e) => e.videos.map((v) => v.vues))).toEqual([1, 1]);
  await page.evaluate(() => localStorage.setItem('gc-suivi', 'non'));
  await page.goto('/video/video-1');
  await joue(page);
  await page.waitForTimeout(500);
  expect(await etat(page, (e) => e.videos.map((v) => v.vues))).toEqual([1, 1]);
});

test('lien partagé : la vidéo s’ouvre sans rideau ; disparue ou en panne, on peut continuer', async ({ page }) => {
  await avecEtat(page, (e) => { e.videos = [video(1), video(2, { url: '/videos/panne.mp4' })]; });
  await page.goto('/video/disparue');
  await expect(lecteur(page).getByText('Cette vidéo n’est plus en ligne.')).toBeVisible();
  await lecteur(page).getByRole('button', { name: 'Voir les nouveautés' }).click();
  await joue(page);
  await page.route('**/videos/panne.mp4', (r) => r.fulfill({ contentType: 'video/mp4', body: 'illisible' }));
  await glisser(page);
  await expect(lecteur(page).getByText('La vidéo ne se lance pas.')).toBeVisible();
  await page.unroute('**/videos/panne.mp4');
  await page.route('**/videos/panne.mp4', (r) => r.fulfill({ path: 'apps/web/public/videos/v2.mp4', contentType: 'video/mp4' }));
  await lecteur(page).getByRole('button', { name: 'Réessayer' }).click();
  await joue(page);
  await lecteur(page).getByRole('button', { name: 'Fermer la vidéo' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: /Gnagnista/ }).first()).toBeAttached();
});

test('la musique se tait pendant une vidéo avec son, puis revient', async ({ page }) => {
  await page.addInitScript(() => {
    const sons: HTMLAudioElement[] = [];
    Object.assign(window, { sons });
    window.Audio = new Proxy(window.Audio, { construct: (C, a: [string?]) => { const s = new C(...a); sons.push(s); return s; } });
  });
  const musique = () => page.evaluate(() => (window as unknown as { sons: HTMLAudioElement[] }).sons.some((s) => !s.paused));
  await avecEtat(page, (e) => { e.videos = [video(1)]; });
  await page.goto('/');
  await page.getByRole('button', { name: 'Musique' }).click();
  await expect.poll(musique).toBe(true);
  await rangee(page).getByRole('link').first().click();
  await joue(page);
  expect(await musique()).toBe(true);
  await lecteur(page).getByRole('button', { name: 'Son' }).click();
  await expect.poll(musique).toBe(false);
  await lecteur(page).getByRole('button', { name: 'Fermer la vidéo' }).click();
  await expect.poll(musique).toBe(true);
});
