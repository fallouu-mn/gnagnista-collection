import { expect, type Page, test as base } from '@playwright/test';

/** Chaque test échoue si la page signale une erreur. */
export const test = base.extend<{ sansErreur: void }>({
  sansErreur: [async ({ page }, use) => {
    const problemes: string[] = [];
    page.on('pageerror', (e) => problemes.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') problemes.push(m.text()); });
    await use();
    expect(problemes).toEqual([]);
  }, { auto: true }],
});
export { expect };

export const surTelephone = (page: Page) => page.viewportSize()!.width <= 760;
export const sansDebordement = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
/** Le menu du haut ou la barre du bas, selon la taille. */
export const menu = (page: Page) => page.getByRole('navigation', { name: surTelephone(page) ? 'Navigation' : 'Pages' });
