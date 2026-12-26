import type { Page } from '@playwright/test';
import { avecEtat, expect, sansDebordement, test, textesTouches, TRACE } from './outils';

type Changer = Parameters<typeof avecEtat>[1];
interface Cas { nom: string; image?: string; articles: boolean }

const IMAGE = ['/photos/awa1.jpg', '/photos/marron1.jpg', '/photos/rouge1.jpg'];
/** Avec et sans photo, avec et sans article, et des noms longs. */
const CAS: Record<number, Cas[]> = {
  1: [{ nom: 'Robes', articles: true }],
  3: [{ nom: 'Ensembles', image: IMAGE[2], articles: true }, { nom: 'Robes', articles: true }, { nom: 'Jupes', image: IMAGE[0], articles: false }],
  8: [
    { nom: 'Ensembles', image: IMAGE[2], articles: true }, { nom: 'Robes', articles: true }, { nom: 'Jupes', image: IMAGE[0], articles: false }, { nom: 'T-shirts', articles: false },
    { nom: 'Grandes tenues de cérémonie', image: IMAGE[1], articles: true }, { nom: 'Traditionnelles', image: IMAGE[1], articles: false }, { nom: 'Foulards', articles: true }, { nom: 'Sacs', articles: false },
  ],
};

const poser = (cas: Cas[]): Changer => (e) => {
  const modele = e.produits[0]!;
  e.categories = cas.map((c, i) => ({ id: `cat-${i}`, nom: c.nom, slug: `cat-${i}`, image: c.image ?? null, visible: true, guideTailles: null }));
  e.produits = cas.flatMap((c, i) => (c.articles ? [{ ...structuredClone(modele), id: `ex-${i}`, slug: `ex-${i}`, nom: `Article ${i}`, categorieId: `cat-${i}`, prixPromo: null, promoFin: null, lies: [] }] : []));
  e.reglages.accueil.aDeux.duos = [];
};

const section = (page: Page) => page.getByRole('region', { name: 'Catégories' });

/** Ce que la cliente voit sur chaque ligne. */
const lignes = (page: Page) => section(page).getByRole('link').evaluateAll((liens) => liens.map((a) => {
  const nom = a.querySelector<HTMLElement>('.font-titre')!;
  const mots = document.createRange();
  mots.selectNodeContents(nom);
  const traits = [...mots.getClientRects()];
  const [photo, cote] = [a.querySelector('img'), a.children[1]];
  const pastille = [...a.querySelectorAll('span')].find((s) => s.textContent === 'Bientôt' && !s.children.length);
  const boite = (e: Element | null | undefined) => { const r = e?.getBoundingClientRect(); return r ? { gauche: r.left, droite: r.right, haut: r.top, bas: r.bottom } : null; };
  return {
    nom: nom.textContent, hauteur: a.getBoundingClientRect().height, traits: new Set(traits.map((r) => Math.round(r.top))).size,
    place: Math.min(a.getBoundingClientRect().right, cote ? cote.getBoundingClientRect().left : Infinity) - Math.max(...traits.map((r) => r.right)),
    images: [...a.querySelectorAll('img')].map((i) => i.getAttribute('src')), photo: boite(photo), pastille: boite(pastille), deborde: !!pastille && pastille.scrollWidth > pastille.clientWidth,
  };
}));

for (const largeur of [360, 390, 768, 1366]) for (const nombre of [1, 3, 8]) {
  test(`${nombre} catégorie${nombre > 1 ? 's' : ''} à ${largeur} px : une photo choisie ou aucune, des lignes régulières`, async ({ page }, essai) => {
    // Quatre largeurs déjà : chacune une fois, au doigt ou à la souris.
    test.skip(!essai.project.name.includes(largeur > 1000 ? '1280' : '390'));
    await page.setViewportSize({ width: largeur, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await avecEtat(page, poser(CAS[nombre]!));
    await page.goto('/');
    await expect(section(page).getByRole('link')).toHaveCount(nombre);
    await page.evaluate(() => document.fonts.ready);
    await section(page).scrollIntoViewIfNeeded();
    const vues = await lignes(page);
    expect(vues.map((l) => [l.nom, l.images, !!l.pastille])).toEqual(CAS[nombre]!.map((c) => [c.nom, c.image ? [c.image] : [], !c.articles]));
    const simples = vues.filter((l) => l.traits === 1).map((l) => l.hauteur);
    expect(Math.max(...simples) - Math.min(...simples)).toBeLessThan(1);
    for (const l of vues) {
      // Le nom ne passe ni sous la photo, ni sous la pastille, ni hors de l'écran.
      expect([l.nom, l.place >= 0, l.deborde]).toEqual([l.nom, true, false]);
      if (!l.photo || !l.pastille) continue;
      if (largeur <= 860) {
        expect(Math.abs(l.pastille.bas - l.photo.bas)).toBeLessThan(1);
        expect([l.pastille.gauche >= l.photo.gauche - 0.5, l.pastille.droite <= l.photo.droite + 0.5]).toEqual([true, true]);
      } else expect(l.pastille.droite).toBeLessThan(l.photo.gauche);
    }
    await sansDebordement(page);
    await expect(page.locator(TRACE)).toHaveCount(1);
    await expect.poll(async () => (await textesTouches(page)).touches).toEqual([]);
    if (process.env.CAPTURES) await section(page).screenshot({ path: `${process.env.CAPTURES}/categories-${largeur}-${nombre}.png` });
  });
}

test('le survol avance le nom et le colore', async ({ page }, essai) => {
  test.skip(!essai.project.name.includes('1280'));
  await avecEtat(page, poser(CAS[3]!));
  await page.goto('/');
  const nom = section(page).getByText('Robes');
  await nom.scrollIntoViewIfNeeded();
  const avant = (await nom.boundingBox())!.x;
  await nom.hover();
  await expect.poll(async () => Math.round((await nom.boundingBox())!.x - avant)).toBe(24);
  await expect(nom).not.toHaveCSS('color', 'rgb(255, 255, 255)');
});
