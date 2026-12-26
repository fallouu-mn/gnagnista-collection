import type { Page } from '@playwright/test';
import { capture, expect, ouvrir, test, titre, toastDit, verifierEcran } from './outils';

const PHOTOS = ['awa1', 'awa2', 'marron1'].map((n) => `apps/web/public/photos/${n}.jpg`);
const bouton = (page: Page, nom: string | RegExp) => page.getByRole('main').getByRole('button', { name: nom, exact: typeof nom === 'string' });
const photos = (page: Page) => page.getByRole('group', { name: /^Photo \d/ });
const choisirPhotos = (page: Page, fichiers = PHOTOS) => page.locator('input[type=file]').setInputFiles(fichiers);
const envoyees = (page: Page) => expect(page.getByRole('progressbar')).toHaveCount(0);
const jourDans = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const produitGarde = (page: Page, nom: string) => page.evaluate((n) => JSON.parse(localStorage.getItem('gc-exemple')!).produits.find((p: { nom: string }) => p.nom === n), nom);

test('ajoute un produit complet en 15 touchers au plus', async ({ page }) => {
  // Compte chaque toucher, y compris ceux qui ouvrent un champ de texte.
  await page.addInitScript(() => {
    const w = window as unknown as { touchers: number };
    w.touchers = 0;
    addEventListener('pointerdown', () => { w.touchers += 1; }, true);
  });
  await ouvrir(page, '/admin');
  const ecrire = async (nom: string, valeur: string) => { const c = page.getByLabel(nom, { exact: true }); await c.click(); await c.fill(valeur); };

  await page.getByRole('link', { name: 'Ajouter un produit' }).click();
  await titre(page, 'Nouveau produit');
  await verifierEcran(page);
  const choix = page.waitForEvent('filechooser');
  await page.getByText('Ajouter des photos').click();
  await (await choix).setFiles(PHOTOS);
  await expect(photos(page)).toHaveCount(3);
  await capture(page, '03-photos');
  // Les photos partent pendant qu'elle remplit la suite.
  await bouton(page, 'Continuer').click();
  await ecrire('Nom', 'Robe Coumba');
  await bouton(page, 'Robes').click();
  await ecrire('Prix (FCFA)', '20000');
  await ecrire('Prix promo', '15000');
  await expect(page.getByText('La cliente verra −25 %')).toBeVisible();
  await bouton(page, '7 jours').click();
  await verifierEcran(page);
  await capture(page, '03-infos');
  await bouton(page, 'Continuer').click();
  for (const t of ['S', 'M', 'L']) await bouton(page, t).click();
  await ecrire('Nombre de pièces, taille M', '4');
  await verifierEcran(page);
  await capture(page, '03-tailles');
  await bouton(page, 'Publier').click();
  await toastDit(page, 'Robe Coumba est en ligne');

  const touchers = await page.evaluate(() => (window as unknown as { touchers: number }).touchers);
  test.info().annotations.push({ type: 'touchers', description: String(touchers) });
  console.log(`Produit complet : ${touchers} touchers`);
  expect(touchers).toBeLessThanOrEqual(15);
  await expect(page.getByRole('main').getByRole('link', { name: /FCFA/ }).first()).toContainText('Robe Coumba');
  const p = await produitGarde(page, 'Robe Coumba');
  expect(p).toMatchObject({ statut: 'EN_LIGNE', prix: 20000, prixPromo: 15000, promoFin: `${jourDans(6)}T23:59:59.999Z`, categorieId: 'cat-robes' });
  expect(p.variantes.map((v: { taille: string; stock: number }) => [v.taille, v.stock])).toEqual([['S', 1], ['M', 4], ['L', 1]]);
  expect(p.medias).toHaveLength(3);
});

test('chaque étape dit ce qui manque', async ({ page }) => {
  await ouvrir(page, '/admin/produits/nouveau');
  await bouton(page, 'Continuer').click();
  await expect(page.getByText('Ajoutez au moins une photo.')).toBeVisible();
  await bouton(page, 'Tailles').click();
  await expect(page.getByRole('heading', { name: 'Les photos' })).toBeVisible();
  await choisirPhotos(page, PHOTOS.slice(0, 1));
  await bouton(page, 'Continuer').click();
  await bouton(page, 'Continuer').click();
  await expect(page.getByText('Donnez un nom à l’article.')).toBeVisible();
  await expect(page.getByText('Écrivez le prix.')).toBeVisible();
  await page.getByLabel('Nom', { exact: true }).fill('Robe');
  await page.getByLabel('Prix (FCFA)').fill('15 000');
  await page.getByLabel('Prix promo').fill('16000');
  await bouton(page, 'Continuer').click();
  await expect(page.getByText('Le prix promo doit être plus bas que le prix normal.')).toBeVisible();
  await page.getByLabel('Prix promo').fill('');
  await bouton(page, 'Continuer').click();
  await bouton(page, 'Publier').click();
  await expect(page.getByText('Choisissez au moins une taille.')).toBeVisible();
});

const dernierJour = (page: Page) => page.getByLabel('Dernier jour de la promo');

test('un prix promo demande son dernier jour, sans rien perdre de la saisie', async ({ page }) => {
  await ouvrir(page, '/admin/produits/nouveau');
  await choisirPhotos(page, PHOTOS.slice(0, 1));
  await bouton(page, 'Continuer').click();
  await expect(dernierJour(page)).toHaveCount(0);
  await page.getByLabel('Nom', { exact: true }).fill('Robe Coumba');
  await page.getByLabel('Prix (FCFA)').fill('20000');
  await page.getByLabel('Prix promo').fill('15000');
  await expect(dernierJour(page)).toBeVisible();
  await expect(page.getByText('La promo s’arrête ce jour-là à minuit. L’ancien prix revient tout seul.')).toBeVisible();
  await page.getByLabel('Description').fill('Tissu léger');

  await bouton(page, 'Continuer').click();
  await expect(page.getByText('Choisissez le dernier jour de la promo.')).toBeInViewport({ ratio: 1 });
  await verifierEcran(page);
  await capture(page, '03-promo-sans-date');
  await dernierJour(page).fill(jourDans(-1));
  await bouton(page, 'Continuer').click();
  await expect(page.getByText('Choisissez aujourd’hui ou une date à venir.')).toBeVisible();
  for (const [champ, valeur] of [['Prix (FCFA)', '20000'], ['Prix promo', '15000'], ['Description', 'Tissu léger'], ['Dernier jour de la promo', jourDans(-1)]] as const) await expect(page.getByLabel(champ)).toHaveValue(valeur);

  for (const [nom, jour] of [['3 jours', jourDans(2)], ['7 jours', jourDans(6)], ['Fin du mois', new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 0)).toISOString().slice(0, 10)]] as const) {
    await bouton(page, nom).click();
    await expect(dernierJour(page)).toHaveValue(jour);
    await expect(bouton(page, nom)).toHaveAttribute('aria-pressed', 'true');
  }
  // Sans prix promo, plus de date : elle ne revient pas toute seule avec un autre prix.
  await page.getByLabel('Prix promo').fill('');
  await expect(dernierJour(page)).toHaveCount(0);
  await page.getByLabel('Prix promo').fill('16000');
  await expect(dernierJour(page)).toHaveValue('');
  await dernierJour(page).fill(jourDans(0));
  await bouton(page, 'Continuer').click();
  await expect(page.getByRole('button', { name: 'Publier' })).toBeVisible();
});

test('une ancienne promo sans date continue ; sa date est demandée quand l’article change', async ({ page }) => {
  await ouvrir(page, '/admin/produits/ex-rouge', (e) => { e.produits[0]!.promoFin = null; });
  // Masquer puis remettre en ligne ne demande rien.
  await page.getByRole('button', { name: 'Masquer de la boutique' }).click();
  await toastDit(page, 'n’est plus en ligne');
  expect(await produitGarde(page, 'Ensemble Sira rouge')).toMatchObject({ statut: 'MASQUE', prixPromo: 20000, promoFin: null });
  await page.goto('/admin/produits/ex-rouge/modifier?etape=photos');
  await bouton(page, 'Infos').click();
  await page.getByLabel('Nom', { exact: true }).fill('Ensemble Sira rubis');
  await bouton(page, 'Enregistrer').click();
  await expect(page.getByText('Choisissez le dernier jour de la promo.')).toBeVisible();
  await expect(page.getByLabel('Nom', { exact: true })).toHaveValue('Ensemble Sira rubis');
  await bouton(page, '3 jours').click();
  await bouton(page, 'Enregistrer').click();
  await toastDit(page, 'Ensemble Sira rubis est à jour');
  expect(await produitGarde(page, 'Ensemble Sira rubis')).toMatchObject({ prixPromo: 20000, promoFin: `${jourDans(2)}T23:59:59.999Z` });
});

test('une promo finie ne gêne plus : la fiche montre le prix normal', async ({ page }) => {
  await ouvrir(page, '/admin/produits/ex-rouge/modifier?etape=infos', (e) => { e.produits[0]!.promoFin = new Date(Date.now() - 1000).toISOString(); });
  await expect(page.getByLabel('Prix (FCFA)')).toHaveValue('25000');
  await expect(page.getByLabel('Prix promo')).toHaveValue('');
  await page.getByLabel('Nom', { exact: true }).fill('Ensemble Sira rubis');
  await bouton(page, 'Enregistrer').click();
  await toastDit(page, 'Ensemble Sira rubis est à jour');
  expect(await produitGarde(page, 'Ensemble Sira rubis')).toMatchObject({ prix: 25000, prixPromo: null, promoFin: null });
});

test('une photo qui finit de partir n’efface pas les messages d’erreur', async ({ page, context }) => {
  await ouvrir(page, '/admin/produits/nouveau');
  await expect(page.getByRole('heading', { name: 'Les photos' })).toBeVisible();
  await context.setOffline(true);
  await choisirPhotos(page, PHOTOS.slice(0, 1));
  await expect(page.getByRole('button', { name: 'Pas envoyée. Réessayer' })).toBeVisible();
  await bouton(page, 'Continuer').click();
  await bouton(page, 'Continuer').click();
  await expect(page.getByText('Écrivez le prix.')).toBeVisible();
  await context.setOffline(false);
  await expect.poll(() => page.evaluate(() => Object.values(localStorage).some((v) => /"cloudinaryId":"[^"]/.test(v) && v.includes('"photos"')))).toBe(true);
  await expect(page.getByText('Écrivez le prix.')).toBeVisible();
});

test('le brouillon revient après un rechargement, photos comprises', async ({ page }) => {
  await ouvrir(page, '/admin/produits/nouveau');
  await choisirPhotos(page, PHOTOS.slice(0, 2));
  await envoyees(page);
  await bouton(page, 'Continuer').click();
  await page.getByLabel('Nom', { exact: true }).fill('Robe Brouillon');
  await page.reload();
  await expect(page.getByText('Votre brouillon est revenu.')).toBeVisible();
  await expect(page.getByLabel('Nom', { exact: true })).toHaveValue('Robe Brouillon');
  await bouton(page, 'Photos').click();
  const image = page.getByRole('img', { name: 'Photo 2' });
  await expect(image).toBeVisible();
  expect(await image.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(100);
  await envoyees(page);
  await bouton(page, 'Recommencer').click();
  await toastDit(page, 'Brouillon effacé');
  await expect(photos(page)).toHaveCount(0);
});

test('une photo coupée par le réseau se renvoie, et la fiche attend', async ({ page, context }) => {
  await ouvrir(page, '/admin/produits/nouveau');
  await expect(page.getByRole('heading', { name: 'Les photos' })).toBeVisible();
  await context.setOffline(true);
  await choisirPhotos(page, PHOTOS.slice(0, 2));
  await expect(page.getByRole('button', { name: 'Pas envoyée. Réessayer' })).toHaveCount(2);
  await expect(page.getByText('Pas de connexion. Votre saisie est gardée')).toBeVisible();
  await capture(page, '03-coupure');
  await context.setOffline(false);
  // Au retour du réseau, tout repart seul.
  await expect(page.getByRole('button', { name: /Pas envoyée/ })).toHaveCount(0);
  await envoyees(page);
});

test('l’ordre des photos se change au doigt et au clavier, et une photo retirée revient', async ({ page }) => {
  await ouvrir(page, '/admin/produits/nouveau');
  await choisirPhotos(page);
  await envoyees(page);
  const sources = () => page.getByRole('img', { name: /^Photo/ }).evaluateAll((l) => l.map((i) => (i as HTMLImageElement).src));
  const avant = await sources();
  const poignee = photos(page).nth(2).locator('span[aria-hidden]');
  const [de, vers] = [(await poignee.boundingBox())!, (await photos(page).first().boundingBox())!];
  await page.mouse.move(de.x + 22, de.y + 22);
  await page.mouse.down();
  await page.mouse.move(vers.x + 80, vers.y + 100, { steps: 12 });
  await page.mouse.move(vers.x + 10, vers.y + 100, { steps: 8 });
  await page.mouse.up();
  await expect.poll(sources).toEqual([avant[2], avant[0], avant[1]]);
  await photos(page).first().focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect.poll(sources).toEqual([avant[0], avant[2], avant[1]]);

  await page.getByRole('button', { name: 'Retirer la photo 2' }).click();
  await expect(photos(page)).toHaveCount(2);
  await page.getByRole('status', { name: 'Messages' }).getByRole('button', { name: 'Annuler' }).click();
  await expect.poll(sources).toEqual([avant[0], avant[2], avant[1]]);
});

test('une image illisible est refusée avec un conseil', async ({ page }) => {
  await ouvrir(page, '/admin/produits/nouveau');
  await page.locator('input[type=file]').setInputFiles({ name: 'faux.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('pas une image') });
  await toastDit(page, 'Essayez une photo JPG ou PNG.');
  await expect(photos(page)).toHaveCount(0);
});

test('crée une catégorie, deux couleurs et regarde l’aperçu', async ({ page }) => {
  await ouvrir(page, '/admin/produits/nouveau');
  await choisirPhotos(page, PHOTOS.slice(0, 1));
  await bouton(page, 'Continuer').click();
  await page.getByLabel('Nom', { exact: true }).fill('T-shirt Lune');
  await page.getByLabel('Prix (FCFA)').fill('8000');
  await bouton(page, '+ Nouvelle').click();
  await page.getByLabel('Nom de la nouvelle catégorie').fill('robes');
  await bouton(page, 'Créer la catégorie').click();
  await expect(page.getByText('Cette catégorie existe déjà.')).toBeVisible();
  await page.getByLabel('Nom de la nouvelle catégorie').fill('T-shirts');
  await bouton(page, 'Créer la catégorie').click();
  await expect(bouton(page, 'T-shirts')).toHaveAttribute('aria-pressed', 'true');
  await bouton(page, 'Continuer').click();

  await page.getByLabel('Une autre taille').fill('38');
  await bouton(page, 'Ajouter').click();
  await bouton(page, 'Préciser la couleur').click();
  await page.getByLabel('Couleur', { exact: true }).fill('blanc');
  await bouton(page, 'Ajouter une autre couleur').click();
  await bouton(page, 'Publier').click();
  await expect(page.getByText('Écrivez le nom de chaque couleur.')).toBeVisible();
  await page.getByLabel('Couleur', { exact: true }).nth(1).fill('noir');
  await capture(page, '03-couleurs', true);
  await bouton(page, 'Voir l’aperçu').click();
  const apercu = page.getByRole('dialog', { name: 'Aperçu pour la cliente' });
  await expect(apercu).toContainText('T-shirt Lune');
  await expect(apercu).toContainText('8 000 FCFA');
  await capture(page, '03-apercu');
  await apercu.getByRole('button', { name: 'Revenir à la fiche' }).click();
  await bouton(page, 'Publier').click();
  await toastDit(page, 'T-shirt Lune est en ligne');
  expect((await produitGarde(page, 'T-shirt Lune')).variantes.map((v: { taille: string; couleur: string }) => `${v.taille} ${v.couleur}`)).toEqual(['38 blanc', '38 noir']);
});

test('modifier le stock garde une vente faite pendant la saisie', async ({ page }) => {
  await ouvrir(page, '/admin/produits/ex-rouge');
  await page.getByRole('link', { name: 'Modifier la fiche' }).click();
  await titre(page, 'Modifier');
  await bouton(page, 'Tailles').click();
  const m = page.getByLabel('Nombre de pièces, taille M, rouge');
  await expect(m).toHaveValue('5');
  await m.fill('7');
  await verifierEcran(page);
  await capture(page, '03-modifier');
  // Elle vend une pièce avant d'enregistrer : 5 devient 4, et ses deux pièces de plus restent à ajouter.
  await page.getByRole('button', { name: 'Retour' }).click();
  await page.getByRole('button', { name: /^Vendu.*taille M$/ }).click();
  await toastDit(page, 'Stock : 5 vers 4');
  await page.getByRole('link', { name: 'Modifier la fiche' }).click();
  await bouton(page, 'Tailles').click();
  await expect(m).toHaveValue('6');
  await bouton(page, 'Enregistrer').click();
  await toastDit(page, 'Ensemble Sira rouge est à jour');
  await titre(page, 'Stock');
  await expect(page.getByRole('status', { name: 'Stock, taille M' })).toHaveText('6');
  // Une seule taille a bougé, et les identifiants n'ont pas changé.
  const p = await produitGarde(page, 'Ensemble Sira rouge');
  expect(p.variantes.map((v: { id: string; stock: number }) => [v.id, v.stock])).toEqual([['ex-rouge-s', 3], ['ex-rouge-m', 6], ['ex-rouge-l', 2], ['ex-rouge-xl', 0]]);
});

test('une copie s’ouvre en brouillon, puis se publie', async ({ page }) => {
  await ouvrir(page, '/admin/produits/ex-awa');
  await page.getByRole('button', { name: 'Dupliquer' }).click();
  await toastDit(page, 'Copie créée');
  await titre(page, 'Modifier');
  await bouton(page, 'Infos').click();
  await expect(page.getByLabel('Nom', { exact: true })).toHaveValue('Robe Awa léopard (copie)');
  await page.getByLabel('Nom', { exact: true }).fill('Robe Awa zèbre');
  await bouton(page, 'Publier').click();
  await toastDit(page, 'Robe Awa zèbre est en ligne');
});

test('des changements non enregistrés reviennent, et peuvent s’oublier', async ({ page }) => {
  await ouvrir(page, '/admin/produits/ex-awa/modifier?etape=infos');
  await page.getByLabel('Prix (FCFA)').fill('17000');
  await page.reload();
  await expect(page.getByText('Vos changements non enregistrés sont revenus.')).toBeVisible();
  await expect(page.getByLabel('Prix (FCFA)')).toHaveValue('17000');
  await bouton(page, 'Les oublier').click();
  await bouton(page, 'Infos').click();
  await expect(page.getByLabel('Prix (FCFA)')).toHaveValue('15000');
});

test('« Compléter la tenue » : la vendeuse choisit les articles, et la fiche les montre', async ({ page }) => {
  await ouvrir(page, '/admin/produits/ex-awa/modifier?etape=infos', (e) => { e.produits.find((p) => p.id === 'ex-awa')!.lies = []; });
  await page.getByText('Matière et tenue complète').click();
  const choix = page.getByRole('group', { name: 'Compléter la tenue' });
  await choix.getByRole('button', { name: 'Ensemble Mame cacao' }).click();
  await choix.getByRole('button', { name: 'Ensemble Mame jaune' }).click();
  await expect(choix.getByRole('button', { name: 'Robe Awa léopard' })).toHaveCount(0);
  await verifierEcran(page);
  await bouton(page, 'Enregistrer').click();
  await toastDit(page, 'Robe Awa léopard est à jour');
  expect((await produitGarde(page, 'Robe Awa léopard')).lies).toEqual(['ex-marron', 'ex-jaune']);
  await page.goto('/produit/robe-awa-leopard');
  await expect(page.getByRole('heading', { name: 'Compléter la tenue' }).locator('..').getByRole('link')).toContainText(['Ensemble Mame cacao', 'Ensemble Mame jaune']);
});
