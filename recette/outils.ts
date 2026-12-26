import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { CategorieAdmin, CommandeAdmin, CommandeCreee, NouvelleCommande, ProduitAdmin } from '@gnagnista/shared';
import { type BrowserContext, expect, type Page, test as base } from '@playwright/test';
import { sql } from '../apps/api/test/outils/postgres';
import { ACCES, NAVIGATEUR, VENDEUSE } from './acces';

export { expect };
export const PHOTOS = ['awa1', 'awa2', 'marron1'].map((n) => `apps/web/public/photos/${n}.jpg`);

/** Un nom jamais pris : chaque test a ses propres articles, et peut tourner en même temps que les autres. */
export const unique = (nom: string) => `${nom} ${Math.random().toString(36).slice(2, 7)}`;
export const enBase = (...scripts: string[]) => sql((JSON.parse(readFileSync(ACCES, 'utf8')) as { databaseUrl: string }).databaseUrl, ...scripts);

/** WhatsApp, Wave et Cloudinary ne sont jamais appelés pour de vrai. */
export async function preparer(context: BrowserContext): Promise<void> {
  for (const app of ['https://wa.me/**', 'https://pay.wave.com/**']) await context.route(app, (r) => r.fulfill({ contentType: 'text/html', body: '<h1>App ouverte</h1>' }));
  await context.route('https://api.cloudinary.com/**', (r) => {
    const id = `gnagnista/${Math.random().toString(36).slice(2)}`;
    const genre = r.request().url().includes('/video/') ? 'video' : 'image';
    return r.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: { public_id: id, secure_url: `https://res.cloudinary.com/essai-recette/${genre}/upload/${id}` } });
  });
  await context.route('https://res.cloudinary.com/**', (r) => r.fulfill(r.request().url().includes('/video/')
    ? { path: 'apps/web/public/videos/v1.mp4', contentType: 'video/mp4' } : { path: PHOTOS[0], contentType: 'image/jpeg' }));
  await context.addInitScript(() => {
    // Le rideau se joue à chaque chargement de l'accueil : la recette ne l'attend pas.
    new MutationObserver((_, o) => { const r = document.getElementById('rideau'); if (r) { r.remove(); document.body.style.overflow = ''; o.disconnect(); } }).observe(document, { childList: true, subtree: true });
    try { localStorage.setItem('gc-son', 'non'); } catch { /* page d'une autre app */ }
  });
}

/** Une erreur dans la page fait échouer le test. Les refus normaux du serveur (401, 404, 409, 422) ne comptent pas. */
export function surveiller(page: Page, problemes: string[]): void {
  page.on('pageerror', (e) => problemes.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/status of (400|401|404|409|422)|ERR_INTERNET_DISCONNECTED|ERR_ABORTED/.test(m.text())) problemes.push(m.text()); });
}

interface Article { nom: string; prix: number; prixPromo?: number; promoFin?: string; stocks?: Record<string, number>; categorieId?: string; lies?: string[] }

export class EspaceVendeuse {
  constructor(readonly page: Page, private origine: string) {}

  async api<T>(methode: 'GET' | 'POST' | 'PATCH' | 'DELETE', chemin: string, corps?: unknown): Promise<T> {
    const r = await this.page.request.fetch(`/api/admin${chemin}`, { method: methode, data: corps, headers: { Origin: this.origine } });
    if (!r.ok()) throw new Error(`${methode} ${chemin} : ${r.status()} ${await r.text()}`);
    return (r.status() === 204 ? undefined : await r.json()) as T;
  }

  /** Une promo a toujours un dernier jour : dans 4 jours si l'essai n'en dit rien. */
  async article({ stocks = { M: 5 }, categorieId, ...a }: Article): Promise<ProduitAdmin> {
    if (a.prixPromo) a.promoFin ??= new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10);
    categorieId ??= (await this.api<{ categories: CategorieAdmin[] }>('GET', '/categories')).categories.find((c) => c.slug === 'robes')!.id;
    return this.api('POST', '/products', {
      ...a, categorieId, statut: 'EN_LIGNE', medias: [1, 2].map((n) => ({ type: 'PHOTO', cloudinaryId: `/photos/awa${n}.jpg`, alt: a.nom })),
      variantes: Object.entries(stocks).map(([taille, stock]) => ({ taille, couleur: '', codeCouleur: null, stock })),
    });
  }

  async stock(p: ProduitAdmin, taille = 'M'): Promise<number> {
    return (await this.api<ProduitAdmin>('GET', `/products/${p.id}`)).variantes.find((v) => v.taille === taille)!.stock;
  }

  commandes = async (q: string) => (await this.api<{ commandes: CommandeAdmin[] }>('GET', `/orders?q=${encodeURIComponent(q)}`)).commandes;
  toast = (texte: string | RegExp) => expect(this.page.getByRole('status', { name: 'Messages' })).toContainText(texte, { timeout: 10_000 });
  bouton = (name: string | RegExp) => this.page.getByRole('main').getByRole('button', { name, exact: typeof name === 'string' });
}

export const test = base.extend<{ problemes: string[]; vendeuse: EspaceVendeuse }>({
  userAgent: NAVIGATEUR,
  // Une adresse par test : la limite de 10 commandes par heure vaut pour une cliente, pas pour toute la recette.
  extraHTTPHeaders: async ({ locale: _ }, use, info) => {
    const [a, b, c] = createHash('sha1').update(`${info.testId}-${info.retry}-${info.repeatEachIndex}`).digest();
    await use({ 'X-Forwarded-For': `10.${a}.${b}.${c}` });
  },
  problemes: [async ({ context, page }, use) => {
    const problemes: string[] = [];
    await preparer(context);
    surveiller(page, problemes);
    await use(problemes);
    expect(problemes).toEqual([]);
  }, { auto: true }],
  /** Déjà connectée, dans son propre navigateur. */
  vendeuse: async ({ browser, baseURL, problemes }, use) => {
    const context = await browser.newContext();
    await preparer(context);
    const page = await context.newPage();
    surveiller(page, problemes);
    const r = await page.request.post('/api/admin/login', { data: VENDEUSE, headers: { Origin: baseURL! } });
    expect(r.status()).toBe(200);
    await use(new EspaceVendeuse(page, baseURL!));
    await context.close();
  },
});

// Les gestes de la cliente.

export const tiroir = (page: Page) => page.getByRole('dialog');
export const toast = (page: Page) => page.getByRole('status', { name: 'Messages' });
export const messageOuvert = (page: Page) => new URL(page.url()).searchParams.get('text') ?? '';
export const ouvrirPanier = (page: Page) => page.getByRole('button', { name: /^(Panier|Ouvrir le panier)/ }).click();

export async function ajouter(page: Page, p: ProduitAdmin, taille = 'M'): Promise<void> {
  await page.goto(`/produit/${p.slug}`);
  // Une seule taille est déjà choisie.
  const bouton = page.getByRole('group', { name: 'Taille' }).getByRole('button', { name: taille, exact: true });
  if (await bouton.getAttribute('aria-pressed') !== 'true') await bouton.click();
  await page.getByRole('button', { name: 'Ajouter au panier' }).click();
  // La dernière pièce a son propre message, sans le nom.
  await expect(toast(page)).toContainText(new RegExp(`${p.nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|dernière pièce`));
}

export async function jusquAuPaiement(page: Page, prenom: string, quartier = 'Mermoz'): Promise<void> {
  await ouvrirPanier(page);
  await tiroir(page).getByRole('button', { name: 'Commander sur WhatsApp' }).click();
  await tiroir(page).getByLabel('Prénom').fill(prenom);
  await tiroir(page).getByLabel('Téléphone').fill('77 123 45 67');
  await tiroir(page).getByLabel('Quartier').fill(quartier);
  await tiroir(page).getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByRole('dialog', { name: 'Paiement' })).toBeVisible();
}
export const commanderWhatsApp = (page: Page) => tiroir(page).getByRole('button', { name: /Commander sur WhatsApp/ }).click();

/** Une commande déjà passée, sans repasser par les écrans. */
export async function commandeDirecte(page: Page, p: ProduitAdmin, prenom: string, plus: Partial<NouvelleCommande> = {}): Promise<CommandeCreee> {
  const r = await page.request.post('/api/orders', {
    data: { lignes: [{ varianteId: p.variantes[0]!.id, quantite: 1 }], prenom, telephone: '77 123 45 67', mode: 'LIVRAISON', quartier: 'Mermoz', paiement: null, totalVu: p.prixPromo ?? p.prix, ...plus },
  });
  expect(r.status(), await r.text()).toBe(201);
  return r.json() as Promise<CommandeCreee>;
}
