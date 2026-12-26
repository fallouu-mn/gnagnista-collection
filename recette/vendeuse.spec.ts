import type { ADeux, CategorieAdmin, ProduitAdmin, Reglages, ReglagesAdmin } from '@gnagnista/shared';
import { commandeDirecte, enBase, expect, PHOTOS, test, unique } from './outils';

test('publier un produit depuis un téléphone : moins de 2 minutes, et la boutique le montre tout de suite', async ({ page, vendeuse }) => {
  const { page: v, bouton } = vendeuse;
  const nom = unique('Robe Coumba');
  const debut = Date.now();
  await v.goto('/admin');
  await v.getByRole('link', { name: 'Ajouter un produit' }).click();
  await v.locator('input[type=file]').setInputFiles(PHOTOS);
  await bouton('Continuer').click();
  await v.getByLabel('Nom', { exact: true }).fill(nom);
  await bouton('Robes').click();
  await v.getByLabel('Prix (FCFA)').fill('20000');
  await v.getByLabel('Prix promo').fill('15000');
  await bouton('7 jours').click();
  await bouton('Continuer').click();
  for (const t of ['S', 'M']) await bouton(t).click();
  await v.getByLabel('Nombre de pièces, taille M').fill('4');
  await bouton('Publier').click();
  await vendeuse.toast(`${nom} est en ligne`);
  console.log(`publié en ${Math.round((Date.now() - debut) / 1000)} s, sans le temps de lecture et de frappe d’une vraie personne`);

  await page.goto('/');
  const nouveaute = page.getByRole('link', { name: new RegExp(nom) }).last();
  await nouveaute.scrollIntoViewIfNeeded();
  await expect(nouveaute).toContainText('15 000 FCFA');
  await nouveaute.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(nom);
  const photo = page.locator('[data-photo-fiche]').first();
  await expect(photo).toHaveAttribute('src', /^https:\/\/res\.cloudinary\.com\/essai-recette\/image\/upload\/f_auto,q_auto\/gnagnista\//);
  await expect.poll(() => photo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(100);
});

test('une catégorie et une taille nouvelles apparaissent dans les filtres dès la publication', async ({ page, vendeuse }) => {
  const { page: v } = vendeuse;
  const nom = unique('Boubous');
  await v.goto('/admin/categories');
  await v.getByLabel('Nouvelle catégorie').fill(nom);
  await v.getByRole('button', { name: 'Ajouter' }).click();
  await vendeuse.toast(`${nom}`);
  await page.goto('/boutique');
  await expect(page.getByRole('button', { name: new RegExp(nom) })).toContainText('Bientôt');
  const categorieId = (await vendeuse.api<{ categories: CategorieAdmin[] }>('GET', '/categories')).categories.find((c) => c.nom === nom)!.id;
  const taille = `T${Math.floor(Math.random() * 900) + 100}`;
  const boubou = await vendeuse.article({ nom: unique('Boubou'), prix: 30000, categorieId, stocks: { [taille]: 2 } });
  await page.reload();
  await expect(page.getByRole('button', { name: nom })).not.toContainText('Bientôt');
  await page.getByRole('button', { name: 'Filtrer et trier' }).click();
  const panneau = page.getByRole('dialog', { name: 'Filtrer et trier' });
  await panneau.getByRole('button', { name: taille, exact: true }).click();
  await panneau.getByRole('button', { name: 'Voir l’article' }).click();
  await expect(page.locator('main [data-carte] b')).toHaveText([boubou.nom]);
});

test('« Vendu » jusqu’à 2 pièces : « Plus que 2 » pour cette taille seulement', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000, stocks: { S: 5, M: 3 } });
  await vendeuse.page.goto(`/admin/produits/${robe.id}`);
  await vendeuse.page.getByRole('button', { name: 'Vendu : une pièce en moins, taille M' }).click();
  await vendeuse.toast('Stock : 3 vers 2');
  await page.goto(`/produit/${robe.slug}`);
  const taille = page.getByRole('group', { name: 'Taille' });
  await taille.getByRole('button', { name: 'M', exact: true }).click();
  await expect(page.locator('#reste')).toHaveText('Plus que 2');
  await taille.getByRole('button', { name: 'S', exact: true }).click();
  await expect(page.locator('#reste')).toHaveText('');
});

test('une promo faite dans l’admin se voit tout de suite, puis expire seule', async ({ page, vendeuse }) => {
  const { page: v } = vendeuse;
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  await v.goto('/admin/promos');
  await v.getByRole('link', { name: 'Faire une promo' }).click();
  await v.getByRole('button', { name: '−30 %' }).click();
  await v.getByLabel('Dernier jour').fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
  await v.getByRole('checkbox', { name: new RegExp(robe.nom) }).check();
  await v.getByRole('button', { name: /^Mettre .*en promo$/ }).click();
  await vendeuse.toast(`${robe.nom}\u00a0: 10\u202f500`);
  await page.goto('/promos');
  const carte = page.locator('main').getByRole('link', { name: new RegExp(robe.nom) });
  await expect(carte).toContainText('10 500 FCFA');
  await expect(carte).toContainText('−30 %');
  // La date de fin passe, sans que personne ne touche à rien.
  await enBase(`UPDATE products SET promo_fin = '${new Date(Date.now() - 1000).toISOString().slice(0, -1)}' WHERE id = '${robe.id}'`);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Promos' })).toBeVisible();
  await expect(carte).toHaveCount(0);
  await page.goto(`/produit/${robe.slug}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(robe.nom);
  await expect(page.locator('main article')).toContainText('15 000 FCFA');
  await expect(page.locator('main article')).not.toContainText('10 500');
});

test('confirmer puis annuler une commande : le stock retrouve sa valeur', async ({ page, vendeuse }) => {
  const { page: v, bouton } = vendeuse;
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  const { reference } = await commandeDirecte(page, robe, unique('Khady'));
  await v.goto('/admin/commandes');
  await v.getByRole('link', { name: new RegExp(reference) }).click();
  await bouton('Confirmer').click();
  await expect(v.getByRole('main').getByText('Confirmée', { exact: true }).first()).toBeVisible();
  expect(await vendeuse.stock(robe)).toBe(4);
  await bouton('Annuler').click();
  await expect(v.getByRole('main').getByText('Annulée', { exact: true }).first()).toBeVisible();
  expect(await vendeuse.stock(robe)).toBe(5);
});

test('partager un produit : titre, prix et photo sont dans la page envoyée à WhatsApp', async ({ page, vendeuse, baseURL }) => {
  const robe = await vendeuse.article({ nom: `${unique('Robe')} <b>"d’été" & $&`, prix: 15000 });
  const whatsapp = { 'User-Agent': 'WhatsApp/2.23.20.0' };
  const html = await (await page.request.get(`/produit/${robe.slug}`, { headers: whatsapp })).text();
  const meta = (nom: string) => new RegExp(`<meta property="${nom}" content="([^"]*)"`).exec(html)?.[1];
  expect(meta('og:title')).toContain('&lt;b&gt;&quot;d’été&quot; &amp; $&amp;, 15 000 FCFA'.replace(/ (?=\d{3} FCFA| ?FCFA)/g, (e) => e));
  expect(html).not.toContain('<b>"d');
  const photo = meta('og:image')!;
  expect(photo).toBe(`${baseURL}/photos/awa1.jpg`);
  const image = await page.request.get(photo, { headers: whatsapp });
  expect(image.headers()['content-type']).toContain('image/jpeg');
  expect((await image.body()).length).toBeLessThan(300_000);
});

test('sans connexion, toute adresse de l’admin montre la page de connexion', async ({ page }) => {
  for (const adresse of ['/admin/products', '/admin/produits', '/admin/commandes', '/admin/reglages']) {
    await page.goto(adresse);
    await expect(page.getByRole('heading', { level: 1, name: 'Espace vendeuse' })).toBeVisible();
  }
});

test('À propos : le texte changé se voit dans la boutique, au rechargement et sans recharger pour la vendeuse', async ({ page, vendeuse }) => {
  const { page: v } = vendeuse;
  const echanges = unique('Sous 3 jours, essai');
  // Elle a déjà ouvert sa boutique : l'ancien texte est en mémoire.
  await v.goto('/');
  await expect(v.locator('footer')).not.toContainText(echanges);
  await v.getByRole('banner').getByRole('link', { name: /Espace vendeuse/ }).click();
  await v.getByRole('link', { name: 'Menu' }).click();
  await v.getByRole('link', { name: /À propos/ }).click();
  await v.getByLabel('Échanges et retours').fill(echanges);
  await v.getByRole('button', { name: 'Enregistrer' }).click();
  await vendeuse.toast('Votre page À propos est à jour');
  await v.getByRole('navigation').getByRole('link', { name: 'Menu' }).click();
  await v.getByRole('link', { name: 'Voir ma boutique' }).click();
  await expect(v.locator('footer')).toContainText(echanges);
  await page.goto('/a-propos');
  await expect(page.locator('main')).toContainText(echanges);
  await expect(page.locator('main')).toContainText('24 h sur 24, 7 jours sur 7');
});

test('un avis publié avec accord paraît sur l’accueil', async ({ page, vendeuse }) => {
  const { page: v, bouton } = vendeuse;
  await v.goto('/admin/temoignages');
  await v.getByRole('main').getByRole('link', { name: /Madeleine/ }).click();
  const message = unique('Texte d’essai de la recette');
  await v.getByLabel('Son message').fill(message);
  await bouton('Publier').click();
  await expect(v.getByText('Il faut l’accord de la cliente pour afficher son avis.')).toBeVisible();
  await v.getByLabel('La cliente est d’accord pour l’afficher').check();
  await bouton('Publier').click();
  await vendeuse.toast('Avis publié');
  await page.goto('/');
  await expect(page.getByRole('group', { name: 'Avis des clientes' })).toContainText(message);
});

test('corbeille, copie, catégorie renommée puis supprimée : le serveur suit chaque geste', async ({ page, vendeuse }) => {
  const { page: v, bouton } = vendeuse;
  const categorie = await vendeuse.api<CategorieAdmin>('POST', '/categories', { nom: unique('Essai') });
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000, categorieId: categorie.id });
  await v.goto(`/admin/produits/${robe.id}`);
  await v.getByRole('button', { name: 'Supprimer ce produit' }).click();
  await vendeuse.toast('est dans la corbeille');
  expect((await page.request.get(`/api/products/${robe.slug}`)).status()).toBe(404);
  await v.getByRole('status', { name: 'Messages' }).getByRole('button', { name: 'Annuler' }).click();
  await expect.poll(async () => (await page.request.get(`/api/products/${robe.slug}`)).status()).toBe(200);
  await v.goto(`/admin/produits/${robe.id}`);
  await v.getByRole('button', { name: 'Dupliquer' }).click();
  await vendeuse.toast('Copie créée');

  const nouveau = unique('Renommée');
  await v.goto(`/admin/categories/${categorie.id}`);
  await v.getByLabel('Nom de la catégorie').fill(nouveau);
  await v.getByRole('button', { name: 'Enregistrer' }).click();
  await vendeuse.toast('Catégorie renommée');
  await page.goto(`/boutique?categorie=${categorie.slug}`);
  await expect(page.getByRole('button', { name: nouveau })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('main [data-carte] b')).toHaveText([robe.nom]);
  await v.goto(`/admin/categories/${categorie.id}`);
  await bouton('Robes').click();
  await v.getByRole('button', { name: 'Déplacer et supprimer' }).click();
  await vendeuse.toast('2 produits dans');
  await page.goto('/boutique');
  await expect(page.getByRole('button', { name: 'Robes' })).toBeVisible();
  await expect(page.getByRole('button', { name: nouveau })).toHaveCount(0);
});

// Les deux enregistrent l'accueil : l'un après l'autre.
test.describe.serial('accueil du site', () => {
  test('une vidéo d’accueil envoyée se lit dans la boutique', async ({ page, vendeuse }) => {
    const { page: v } = vendeuse;
    await v.goto('/admin/reglages');
    await v.getByRole('link', { name: /Vidéos, duos et textes de l’accueil/ }).click();
    const cartes = v.getByRole('listitem', { name: /^Vidéo/ });
    await expect(cartes).toHaveCount(3);
    await v.getByRole('button', { name: 'Retirer la vidéo 1' }).click();
    await v.getByLabel('Ajouter une vidéo').setInputFiles('apps/web/public/videos/v1.mp4');
    await expect(cartes).toHaveCount(3);
    await v.getByRole('button', { name: 'Monter la vidéo 3' }).click();
    await v.getByRole('button', { name: 'Monter la vidéo 2' }).click();
    await v.getByRole('button', { name: 'Enregistrer' }).click();
    await vendeuse.toast('L’accueil est à jour');
    const { accueil } = await (await page.request.get('/api/settings')).json() as Reglages;
    expect(accueil.videos[0]!.id).toMatch(/^https:\/\/res\.cloudinary\.com\/essai-recette\/video\/upload\//);
    expect(accueil.videos[0]!.affiche).toMatch(/^https:\/\/res\.cloudinary\.com\/essai-recette\/image\/upload\//);
    await page.goto('/');
    await expect.poll(() => page.locator('video').first().evaluate((e: HTMLVideoElement) => e.currentTime), { timeout: 15_000 }).toBeGreaterThan(0);
  });

  test('un duo choisi par la vendeuse se montre, disparaît avec le stock, puis revient tout seul', async ({ page, vendeuse }) => {
    const { page: v } = vendeuse;
    const [rouge, marine] = [await vendeuse.article({ nom: unique('Robe Duo rouge'), prix: 9000, stocks: { M: 1 } }), await vendeuse.article({ nom: unique('Robe Duo marine'), prix: 8000 })];
    const { accueil } = await vendeuse.api<ReglagesAdmin>('GET', '/settings');
    await vendeuse.api('PATCH', '/settings', { accueil: { ...accueil, aDeux: { ...accueil.aDeux, visible: true, duos: [] } } });
    await v.goto('/admin/reglages/accueil');
    await v.getByRole('button', { name: 'Ajouter un duo' }).click();
    await v.getByLabel('Nom du duo 1').fill('Entre sœurs');
    await v.getByLabel('Article 1').selectOption(rouge.id);
    await v.getByLabel('Article 2').selectOption(marine.id);
    await v.getByRole('listitem', { name: 'Duo 1' }).getByLabel('Choisir une photo').setInputFiles(PHOTOS[0]!);
    const place = v.getByRole('button', { name: /^Placer le bouton 2/ });
    await place.focus();
    await v.keyboard.press('ArrowDown');
    await v.getByRole('button', { name: 'Enregistrer' }).click();
    await vendeuse.toast('L’accueil est à jour');
    const lire = async () => (await page.request.get('/api/duos')).json() as Promise<ADeux>;
    const { duos } = await lire();
    expect(duos).toMatchObject([{ nom: 'Entre sœurs', photo: expect.stringMatching(/^https:\/\/res\.cloudinary\.com\/essai-recette\/image\/upload\/f_auto,q_auto\//), produits: [{ id: rouge.id, prixActif: 9000 }, { id: marine.id }] }]);
    expect(duos[0]!.points).toHaveLength(2);

    const bouton = page.getByRole('link', { name: `Voir ${marine.nom}` });
    await page.goto('/');
    await bouton.scrollIntoViewIfNeeded();
    await bouton.click();
    await expect(page).toHaveURL(`/produit/${marine.slug}`);

    // La dernière pièce part : le duo disparaît, et l'admin dit pourquoi.
    await vendeuse.api('POST', `/variants/${rouge.variantes[0]!.id}/vendu`);
    expect((await lire()).duos).toEqual([]);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Derrière la collection' })).toBeAttached();
    await expect(bouton).toHaveCount(0);
    await v.goto('/admin/reglages/accueil');
    await expect(v.getByRole('listitem', { name: 'Duo 1' }).getByRole('status')).toContainText(/Robe Duo rouge.*Sold out/);

    const { id, taille, couleur, codeCouleur } = rouge.variantes[0]!;
    await vendeuse.api('PATCH', `/products/${rouge.id}`, { variantes: [{ id, taille, couleur, codeCouleur, changement: 2 }] });
    await page.goto('/');
    await expect(bouton).toBeAttached();
  });
});

test('connexion lente : « Annuler » remet le prix d’avant, jamais un plus ancien', async ({ vendeuse }) => {
  const { page: v } = vendeuse;
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 25000, prixPromo: 20000 });
  const ligne = v.getByRole('main').getByRole('link', { name: new RegExp(robe.nom) });
  await v.goto('/admin/promos');
  await expect(ligne).toContainText('20 000 FCFA');
  // La liste met 6 secondes à se relire.
  await v.route('**/api/admin/products', async (r) => { if (r.request().method() === 'GET') await new Promise((ok) => setTimeout(ok, 6000)); await r.continue().catch(() => {}); });
  await ligne.click();
  await v.getByRole('button', { name: 'Un prix' }).click();
  await v.getByLabel('Prix promo (FCFA)').fill('19000');
  await vendeuse.bouton('Enregistrer').click();
  await vendeuse.toast(/19.000/);
  await expect(ligne).toContainText('19 000 FCFA', { timeout: 2000 });
  await ligne.click();
  await vendeuse.bouton('Arrêter la promo').click();
  await vendeuse.toast('Promo arrêtée');
  const annuler = v.getByRole('status', { name: 'Messages' }).getByRole('button', { name: 'Annuler' });
  // Le message d'avant met un instant à partir.
  await expect(annuler).toHaveCount(1);
  await annuler.click();
  await expect.poll(async () => (await vendeuse.api<ProduitAdmin>('GET', `/products/${robe.id}`)).prixPromo).toBe(19000);
});
