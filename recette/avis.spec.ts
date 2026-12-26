import type { Page } from '@playwright/test';
import { expect, test, unique } from './outils';

// L'un après l'autre : la page suit la vendeuse en direct, et les avis de l'un arriveraient pendant la lecture de l'autre.
test.describe.configure({ mode: 'default' });

/** Tout le chemin d'un avis, comme Gnagna le fera : saisi dans Plus, Témoignages, puis lu sur l'accueil. */
for (const [nom, ecran] of [['téléphone', { width: 390, height: 844 }], ['ordinateur', { width: 1366, height: 768 }]] as const) test(`trois avis, avec emojis et un long texte : saisis, affichés, modifiés, masqués, supprimés (${nom})`, async ({ page, vendeuse }) => {
  test.setTimeout(150_000);
  const { page: v } = vendeuse;
  await Promise.all([page.setViewportSize(ecran), v.setViewportSize(ecran)]);
  const main = v.getByRole('main');
  const ligne = (qui: string) => main.getByRole('link', { name: new RegExp(qui) });
  const bouton = (name: string) => main.getByRole('button', { name, exact: true });
  const accord = v.getByLabel('La cliente est d’accord pour l’afficher');
  const long = `${'Essai de la recette 😍 : la coupe tombe bien et le tissu est doux 👗✨. '.repeat(8)}Fin du long texte 💃🏾`;
  const avis = [[unique('Awa'), `Essai de la recette, court 😍 ${unique('un')}`], [unique('Bineta'), long], [unique('Coumba'), `Essai de la recette 🙏🏾❤️ ${unique('trois')}`]] as const;
  expect(long.length).toBeLessThanOrEqual(600);

  // 1. Le chemin de la vendeuse : Plus, Témoignages, Ajouter un avis.
  await v.goto('/admin/plus');
  await main.getByRole('link', { name: /Témoignages/ }).click();
  for (const [i, [qui, texte]] of avis.entries()) {
    await main.getByRole('link', { name: 'Ajouter un avis' }).click();
    await v.getByLabel('Son nom').fill(qui);
    await v.getByLabel('Son message').fill(texte);
    // Sans l'accord, rien ne s'enregistre, ni caché, ni affiché.
    if (!i) for (const geste of ['Enregistrer', 'Publier']) {
      await bouton(geste).click();
      await expect(v.getByText('Il faut l’accord de la cliente')).toBeVisible();
      expect(JSON.stringify(await vendeuse.api('GET', '/testimonials'))).not.toContain(qui);
    }
    await accord.check();
    await bouton('Publier').click();
    await vendeuse.toast(`Avis publié : ${qui}`);
    await expect(ligne(qui)).toContainText('Affiché');
  }

  // 2. L'accueil les montre, en entier.
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Elles en parlent' })).toBeAttached();
  const rangee = page.getByRole('group', { name: 'Avis des clientes' });
  for (const [qui, texte] of avis) {
    const carte = rangee.locator('figure', { hasText: qui });
    await expect(carte).toContainText(texte);
    // Aucun mot ne dépasse de sa carte, et rien ne le recouvre ni ne le coupe.
    expect(await carte.evaluate((c) => {
      const cadre = c.getBoundingClientRect();
      return [...c.querySelectorAll('blockquote, b')].flatMap((e) => { const m = document.createRange(); m.selectNodeContents(e); return [...m.getClientRects()]; })
        .filter((r) => r.left < cadre.left - 1 || r.right > cadre.right + 1 || r.top < cadre.top - 1 || r.bottom > cadre.bottom + 1).length;
    })).toBe(0);
    expect(await carte.locator('blockquote').evaluate((b) => { const s = getComputedStyle(b); return parseFloat(s.fontSize) >= 28 && b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1; })).toBe(true);
  }
  expect(await rangee.evaluate((r) => r.scrollHeight - r.clientHeight)).toBeLessThanOrEqual(0);

  // 3. Un avis toutes les 7 secondes.
  const vu = () => rangee.evaluate((r) => Math.round(r.scrollLeft / r.clientWidth));
  const nombre = await rangee.locator('figure').count();
  await rangee.evaluate((r) => { r.scrollIntoView({ block: 'center', behavior: 'instant' }); });
  await page.mouse.move(2, 90);
  const attendre = async (n: number, delai: number) => { await expect.poll(vu, { timeout: delai, intervals: [50] }).toBe(n); return Date.now(); };
  const debut = await attendre(1, 9000);
  const duree = (await attendre(2, 9000)) - debut;
  expect(duree).toBeGreaterThan(6000);
  expect(duree).toBeLessThan(8500);

  // 4. Le bouton pause : plus rien ne bouge. Au doigt ou à la souris, on avance quand même.
  await page.getByRole('button', { name: 'Mettre le défilement en pause' }).click();
  await page.waitForTimeout(500);
  const arrete = await vu();
  await glisser(page, rangee, arrete ? 1 : -1);
  await expect.poll(vu, { timeout: 4000 }).toBe(arrete ? arrete - 1 : 1);
  const pose = await vu();
  await page.mouse.move(2, 90);
  await page.waitForTimeout(8000);
  expect(await vu()).toBe(pose);
  await page.getByRole('button', { name: 'Relancer le défilement' }).click();
  await page.mouse.move(2, 90);
  await expect.poll(vu, { timeout: 9500 }).toBe((pose + 1) % nombre);

  // 5. Modifier, masquer, puis annuler.
  const [qui, texte] = avis[0];
  const surAccueil = async (attendu: boolean, mots = texte) => { await expect(async () => { await page.goto('/'); await page.waitForTimeout(1500); expect(await rangee.getByText(mots).count()).toBe(attendu ? 1 : 0); }).toPass({ timeout: 15_000 }); };
  await ligne(qui).click();
  const corrige = `${texte} Et livrée le jour même 🎉`;
  await v.getByLabel('Son message').fill(corrige);
  await bouton('Enregistrer').click();
  await vendeuse.toast('Avis à jour');
  await surAccueil(true, corrige);
  await ligne(qui).click();
  await bouton('Masquer').click();
  await vendeuse.toast('Avis masqué');
  await surAccueil(false);
  await v.getByRole('button', { name: 'Annuler' }).last().click();
  await expect(ligne(qui)).toContainText('Affiché');
  await surAccueil(true);

  // 6. Supprimer, annuler : le même avis revient. Puis tout est retiré.
  await ligne(qui).click();
  await v.getByRole('button', { name: 'Supprimer cet avis' }).click();
  await vendeuse.toast('Avis supprimé');
  await expect(ligne(qui)).toHaveCount(0);
  await surAccueil(false);
  await v.getByRole('button', { name: 'Annuler' }).last().click();
  await expect(ligne(qui)).toContainText('Affiché');
  await surAccueil(true, corrige);
  for (const [cliente] of avis) {
    await ligne(cliente).click();
    await v.getByRole('button', { name: 'Supprimer cet avis' }).click();
    await expect(ligne(cliente)).toHaveCount(0);
  }
});

/** `sens` 1 : vers l'avis précédent. Un vrai doigt au téléphone, la souris qui tire sur ordinateur. */
async function glisser(page: Page, rangee: ReturnType<Page['getByRole']>, sens: 1 | -1): Promise<void> {
  const b = (await rangee.boundingBox())!;
  const [x, y] = [b.x + b.width / 2, b.y + Math.min(80, b.height / 2)];
  const loin = b.width * 0.45 * sens;
  if (page.viewportSize()!.width <= 760) {
    const doigt = await page.context().newCDPSession(page);
    const toucher = (type: 'touchStart' | 'touchMove' | 'touchEnd', ou?: number) => doigt.send('Input.dispatchTouchEvent', { type, touchPoints: ou === undefined ? [] : [{ x: ou, y }] });
    const depart = x - loin * 0.8;
    await toucher('touchStart', depart);
    for (let i = 1; i <= 12; i++) { await toucher('touchMove', depart + (loin * 1.6 * i) / 12); await page.waitForTimeout(16); }
    await toucher('touchEnd');
    return;
  }
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + loin * 0.5, y, { steps: 5 });
  await page.mouse.move(x + loin * 1.3, y, { steps: 5 });
  await page.mouse.up();
}
