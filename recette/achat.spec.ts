import { type CommandeAdmin, fcfa, type Ventes } from '@gnagnista/shared';
import { chromium } from '@playwright/test';
import { ajouter, commanderWhatsApp, expect, jusquAuPaiement, messageOuvert, ouvrirPanier, preparer, test, tiroir, toast, unique } from './outils';

test('commander 3 articles, dont un en promo : le total du message est exact', async ({ page, vendeuse, baseURL }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  const ensemble = await vendeuse.article({ nom: unique('Ensemble'), prix: 25000, prixPromo: 19900 });
  const jupe = await vendeuse.article({ nom: unique('Jupe'), prix: 8000, stocks: { 'Taille unique': 3 } });
  const prenom = unique('Fatou');
  await ajouter(page, robe);
  await ajouter(page, ensemble);
  await ajouter(page, jupe, 'Taille unique');
  await jusquAuPaiement(page, prenom);
  await commanderWhatsApp(page);
  await page.waitForURL('https://wa.me/221783655983?**');
  const message = messageOuvert(page);
  const [commande] = await vendeuse.commandes(prenom);
  expect(message).toContain(`*Commande ${commande!.reference}*`);
  expect(message).toContain(`${ensemble.nom}, taille M (promo)\n   1 x 19 900 = 19 900 FCFA\n   ${baseURL}/produit/${ensemble.slug}`);
  expect(message).toContain(`${jupe.nom}, taille unique\n   1 x 8 000 = 8 000 FCFA`);
  expect(message).toContain('*Total : 42 900 FCFA* (hors livraison)');
  expect(message).toContain(`Prénom : ${prenom}\nTéléphone : +221 77 123 45 67\nLivraison à : Mermoz`);
  expect(commande).toMatchObject({ statut: 'NOUVELLE', total: 42900, telephone: '+221771234567', quartier: 'Mermoz', paiement: null });
  // Sans paiement, rien n'est réservé.
  expect(await vendeuse.stock(robe)).toBe(5);
});

test('au retour de WhatsApp, elle dit si le message est parti, et la vendeuse le voit', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  const prenom = unique('Fatou');
  await ajouter(page, robe);
  await jusquAuPaiement(page, prenom);
  await commanderWhatsApp(page);
  await page.waitForURL('https://wa.me/**');
  const [{ id, reference }] = await vendeuse.commandes(prenom) as [CommandeAdmin];
  const v = vendeuse.page;
  await v.goto(`/admin/commandes/${id}`);
  await expect(v.getByText('Envoi non confirmé', { exact: true })).toBeVisible();
  const lien = new URL((await v.getByRole('link', { name: 'Écrire à la cliente' }).getAttribute('href'))!);
  expect(lien.origin + lien.pathname).toBe('https://wa.me/221771234567');
  expect(lien.searchParams.get('text')).toContain(`*${reference}*`);
  // Elle revient sans avoir envoyé : la même commande repart.
  await page.goBack();
  const question = page.getByRole('dialog', { name: 'Avez-vous envoyé votre message ?' });
  await question.getByRole('link', { name: 'Envoyer le message' }).click();
  await page.waitForURL('https://wa.me/**');
  expect(messageOuvert(page)).toContain(`*Commande ${reference}*`);
  await page.goBack();
  await question.getByRole('button', { name: 'Oui, c’est envoyé' }).click();
  await expect(page.getByRole('dialog', { name: `Merci ${prenom} !` })).toContainText(reference);
  expect((await vendeuse.commandes(prenom)).map((c) => [c.reference, c.envoiConfirme])).toEqual([[reference, true]]);
  await v.reload();
  await expect(v.getByRole('link', { name: 'Écrire à la cliente' })).toBeVisible();
  await expect(v.getByText('Envoi non confirmé', { exact: true })).toHaveCount(0);
});

test('« Vendu », commande livrée, ventes du jour, puis cliente effacée', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  const { page: v, bouton } = vendeuse;
  const lire = () => vendeuse.api<Ventes>('GET', '/ventes?periode=jour');
  const avant = await lire();
  const prenom = unique('Fatou');
  await ajouter(page, robe);
  await jusquAuPaiement(page, prenom);
  await commanderWhatsApp(page);
  await page.waitForURL('https://wa.me/**');
  const [{ id }] = await vendeuse.commandes(prenom) as [CommandeAdmin];
  expect((await lire()).total).toBe(avant.total);
  await v.goto(`/admin/commandes/${id}`);
  await bouton('Confirmer').click();
  await vendeuse.toast('le stock a baissé');
  await v.goto(`/admin/produits/${robe.id}`);
  await v.getByRole('button', { name: 'Vendu : une pièce en moins, taille M' }).click();
  await vendeuse.toast('Vendu à 15 000 FCFA');
  const apres = await lire();
  expect([apres.total - avant.total, apres.site.commandes - avant.site.commandes, apres.horsSite.total - avant.horsSite.total]).toEqual([30000, 1, 15000]);
  await v.goto('/admin/ventes');
  await expect(v.getByRole('region', { name: 'Total des ventes' })).toContainText(fcfa(apres.total));

  await v.goto(`/admin/commandes/${id}`);
  await bouton('Livrée').click();
  await v.getByRole('button', { name: 'Effacer ses informations' }).click();
  await v.getByRole('button', { name: 'Effacer pour toujours' }).click();
  await vendeuse.toast('informations effacées');
  expect(await vendeuse.commandes(prenom)).toHaveLength(0);
  expect(await vendeuse.api<CommandeAdmin>('GET', `/orders/${id}`)).toMatchObject({ prenom: null, telephone: null, quartier: null, statut: 'LIVREE', total: 15000 });
  expect((await lire()).total).toBe(apres.total);
});

test('un prix change pendant que le panier est ouvert : la cliente est prévenue avant de commander', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  const prenom = unique('Awa');
  await ajouter(page, robe);
  await jusquAuPaiement(page, prenom);
  await expect(tiroir(page)).toContainText('15 000 FCFA');
  await vendeuse.api('PATCH', `/products/${robe.id}`, { prix: 17000 });
  await commanderWhatsApp(page);
  const panier = page.getByRole('dialog', { name: 'Votre panier' });
  await expect(panier.getByRole('alert')).toContainText('Votre panier a changé');
  await expect(panier).toContainText('Nouveau prix : 17 000 FCFA, au lieu de 15 000 FCFA');
  await expect(panier.getByTestId('total')).toHaveText('17 000 FCFA');
  expect(await vendeuse.commandes(prenom)).toHaveLength(0);
  // Elle valide le nouveau total.
  await panier.getByRole('button', { name: 'Commander sur WhatsApp' }).click();
  await tiroir(page).getByRole('button', { name: 'Continuer' }).click();
  await commanderWhatsApp(page);
  await page.waitForURL('https://wa.me/**');
  expect(messageOuvert(page)).toContain('*Total : 17 000 FCFA*');
});

test('une taille épuisée entre-temps : la commande est refusée avec un message clair', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000, stocks: { S: 4, M: 1 } });
  const prenom = unique('Khady');
  await ajouter(page, robe);
  await jusquAuPaiement(page, prenom);
  await vendeuse.api('POST', `/variants/${robe.variantes.find((v) => v.taille === 'M')!.id}/vendu`);
  await commanderWhatsApp(page);
  const panier = page.getByRole('dialog', { name: 'Votre panier' });
  await expect(panier.getByRole('alert')).toBeVisible();
  console.log('message affiché :', await panier.getByRole('alert').innerText());
  await expect(panier).toContainText('Épuisé dans cette taille');
  expect(await vendeuse.commandes(prenom)).toHaveLength(0);
});

test('« Sold out » : visible, impossible à commander, puis achetable dès que la vendeuse remet du stock', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000, prixPromo: 12000, stocks: { S: 0, M: 0 } });
  await page.goto(`/boutique?q=${encodeURIComponent(robe.nom)}`);
  await expect(page.locator('main [data-carte]')).toContainText('Sold out');
  await page.goto(`/produit/${robe.slug}`);
  await expect(page.getByRole('link', { name: 'Me prévenir de son retour' })).toBeVisible();
  const refus = await page.request.post('/api/orders', {
    data: { lignes: [{ varianteId: robe.variantes[0]!.id, quantite: 1 }], prenom: 'Khady', telephone: '771234567', mode: 'LIVRAISON', quartier: 'Mermoz', paiement: 'WAVE', totalVu: 12000 },
  });
  expect(refus.status()).toBe(409);
  // La vendeuse passe par la liste de ses produits.
  const v = vendeuse.page;
  await v.goto(`/admin/produits?q=${encodeURIComponent(robe.nom)}`);
  await v.getByRole('link', { name: `Remettre du stock : ${robe.nom}` }).click();
  await v.getByRole('button', { name: 'Corriger le stock' }).click();
  await v.getByRole('button', { name: 'Ajouter une pièce, taille M' }).click();
  await v.getByRole('button', { name: 'Enregistrer' }).click();
  await vendeuse.toast('Taille M : 0 vers 1');
  await page.reload();
  await page.getByRole('button', { name: 'M', exact: true }).click();
  await expect(page.locator('#reste')).toHaveText('Dernière pièce');
  await page.getByRole('button', { name: 'Ajouter au panier' }).click();
  await expect(page.getByTestId('nombre').filter({ visible: true })).toHaveText('1');
});

test('fermer puis rouvrir le navigateur : le panier est toujours là', async ({ vendeuse, baseURL }, info) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  const lancer = async () => {
    const contexte = await chromium.launchPersistentContext(info.outputPath('profil'), { baseURL, locale: 'fr-FR', viewport: { width: 390, height: 844 } });
    await preparer(contexte);
    return contexte;
  };
  let navigateur = await lancer();
  await ajouter(await navigateur.newPage(), robe);
  await navigateur.close();
  navigateur = await lancer();
  const page = await navigateur.newPage();
  await page.goto('/');
  await ouvrirPanier(page);
  await expect(page.getByRole('dialog', { name: 'Votre panier' })).toContainText(robe.nom);
  await expect(page.getByTestId('total')).toHaveText('15 000 FCFA');
  await navigateur.close();
});

test('sans prénom, téléphone ni quartier, rien ne part ; en retrait, le quartier n’est pas demandé et le message le dit', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  const prenom = unique('Sokhna');
  await ajouter(page, robe);
  await ouvrirPanier(page);
  await tiroir(page).getByRole('button', { name: 'Commander sur WhatsApp' }).click();
  await tiroir(page).getByRole('button', { name: 'Continuer' }).click();
  await expect(tiroir(page).getByLabel('Prénom')).toHaveAccessibleDescription('Écrivez votre prénom.');
  await expect(tiroir(page).getByLabel('Quartier')).toHaveAccessibleDescription('Écrivez votre quartier, ou votre ville.');
  await expect(page).toHaveURL(/\/produit\//);
  await tiroir(page).getByRole('button', { name: /Venir sur place/ }).click();
  await expect(tiroir(page).getByLabel('Quartier')).toHaveCount(0);
  await expect(tiroir(page).getByLabel('Téléphone')).toHaveAccessibleDescription(/Écrivez votre numéro de téléphone\.$/);
  await tiroir(page).getByLabel('Prénom').fill(prenom);
  await tiroir(page).getByLabel('Téléphone').fill('+33 6 12 34 56 78');
  await tiroir(page).getByRole('button', { name: 'Continuer' }).click();
  await commanderWhatsApp(page);
  await page.waitForURL('https://wa.me/**');
  expect(messageOuvert(page)).toContain(`Prénom : ${prenom}\nTéléphone : +33 6 12 34 56 78\nRetrait sur place, à Thiaroye`);
  expect((await vendeuse.commandes(prenom))[0]).toMatchObject({ mode: 'RETRAIT', quartier: null });
});

test('deux fois le même article : un seul toast à jour, sans cacher le bouton ; puis 10 de suite, sans gêne', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 1000, stocks: { M: 20 } });
  await ajouter(page, robe);
  const achat = page.getByRole('button', { name: /Ajout/ });
  await achat.click();
  await expect(toast(page)).toContainText('quantité : 2');
  await expect(toast(page).locator('p')).toHaveCount(1);
  await expect(achat).toBeInViewport({ ratio: 1 });
  const debut = Date.now();
  for (let i = 0; i < 10; i++) await achat.click();
  const duree = Date.now() - debut;
  console.log(`10 ajouts de suite : ${duree} ms`);
  await expect(page.getByTestId('nombre').filter({ visible: true })).toHaveText('12');
  await expect(toast(page)).toContainText('quantité : 12');
  await expect(toast(page).locator('p')).toHaveCount(1);
  expect(duree).toBeLessThan(10_000);
});

test('retirer puis « Annuler » : même taille, même quantité', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000, stocks: { S: 4, L: 4 } });
  await ajouter(page, robe, 'L');
  await ouvrirPanier(page);
  const panier = page.getByRole('dialog', { name: 'Votre panier' });
  const quantite = panier.getByRole('group', { name: `Quantité, ${robe.nom}, taille L` });
  await quantite.getByRole('button', { name: 'Ajouter un' }).click();
  await panier.getByRole('button', { name: `Retirer ${robe.nom}, taille L` }).click();
  await expect(panier).toContainText('Il est vide pour l’instant.');
  await toast(page).getByRole('button', { name: 'Annuler' }).click();
  await expect(quantite.locator('output')).toHaveText('2');
});

test('naviguer vite puis Retour : aucune transition ne reste bloquée', async ({ page }) => {
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: /^(Navigation|Pages)$/ });
  for (const nom of ['Boutique', 'Promos', 'Accueil', 'Boutique', 'Promos']) await menu.getByRole('link', { name: nom }).click({ noWaitAfter: true });
  await page.goBack();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: /Gnagnista Collection/ })).toBeVisible();
  await expect(page.getByTestId('transition')).toBeEmpty();
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1, name: 'Boutique' })).toBeVisible();
  await expect(page.getByTestId('transition')).toBeEmpty();
});

test('animations réduites : chaque page reste complète et lisible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [adresse, titres] of [['/', ['Vient d’arriver', 'Derrière la collection', 'Choisissez, écrivez-nous']], ['/a-propos', []], ['/boutique', []]] as const) {
    await page.goto(adresse);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const nom of titres) {
      const titre = page.getByRole('heading', { level: 2, name: nom });
      await titre.scrollIntoViewIfNeeded();
      await expect(titre).toBeInViewport();
    }
    // Aucun texte ne reste transparent ou décalé par une animation jamais jouée.
    const caches = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('main h1, main h2, main p, main li')].filter((e) => {
      const s = getComputedStyle(e);
      return e.innerText.trim() && e.offsetHeight > 0 && (s.opacity === '0' || s.visibility === 'hidden');
    }).map((e) => e.innerText.slice(0, 40)));
    expect(caches).toEqual([]);
  }
});

test('la photo de l’article se voit avant la réponse du serveur, puis la galerie prend sa place exacte', async ({ page, vendeuse }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  let repondre!: () => void;
  const attente = new Promise<void>((r) => { repondre = r; });
  await page.route(`**/api/products/${robe.slug}`, async (route) => { await attente; await route.continue(); });
  await page.goto(`/produit/${robe.slug}`);
  const avance = page.locator('.photo-avance img');
  await expect(page.locator('[data-place-photo]')).toBeAttached();
  await expect(page.getByTestId('rideau')).toHaveCount(0);
  const place = await avance.boundingBox();
  // Rien d'opaque devant elle : chaque élément posé dessus est transparent.
  const caches = await avance.evaluate((image) => {
    const { left, bottom } = image.getBoundingClientRect();
    return document.elementsFromPoint(left + 20, bottom - 12).filter((e) => !e.matches('body, html, .photo-avance, .photo-avance *') && getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)').map((e) => e.outerHTML.slice(0, 120));
  });
  expect(caches).toEqual([]);
  repondre();
  await expect(page.getByRole('heading', { name: robe.nom, level: 1 })).toBeVisible();
  await expect(avance).toHaveCount(0);
  expect(await page.locator('[data-photo-fiche]').boundingBox()).toEqual(place);
});
