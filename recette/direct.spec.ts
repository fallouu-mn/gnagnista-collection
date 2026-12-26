import type { AccueilAdmin, CategorieAdmin, ProduitAdmin, ReglagesAdmin } from '@gnagnista/shared';
import type { BrowserContext, Page } from '@playwright/test';
import { VENDEUSE } from './acces';
import { ajouter, commandeDirecte, commanderWhatsApp, enBase, type EspaceVendeuse, expect as attendu, ouvrirPanier, PHOTOS, surveiller, test, tiroir, unique } from './outils';

/** « Tout changement fait par Gnagna apparaît tout de suite. » La page ouverte chez la cliente n'est jamais touchée : elle doit suivre seule. */
const MAX = 20_000;
const expect = attendu.configure({ timeout: MAX });

interface Cas {
  action: string;
  /** La page que la cliente regarde. */
  adresse: string;
  avant: (cliente: Page) => Promise<void>;
  faire: () => Promise<void>;
  apres: (cliente: Page) => Promise<void>;
}

/** Une page par action, toutes ouvertes en même temps. Le temps part de la réponse du serveur à la vendeuse. */
async function suivre(clientes: BrowserContext, vendeuse: EspaceVendeuse, problemes: string[], cas: Cas[]): Promise<void> {
  let enregistre = 0;
  const noter = (r: { url(): string; ok(): boolean; request(): { method(): string } }) => { if (r.request().method() !== 'GET' && r.ok() && /\/api\/admin\/(?!uploads|notifications)/.test(r.url())) enregistre = Date.now(); };
  vendeuse.page.on('response', noter);
  const pages: Page[] = [];
  for (const c of cas) {
    const page = await clientes.newPage();
    surveiller(page, problemes);
    await page.goto(c.adresse);
    await c.avant(page);
    // Un rechargement effacerait cette marque.
    await page.evaluate(() => { (window as unknown as { intacte: boolean }).intacte = true; });
    pages.push(page);
  }
  const attentes: Promise<string>[] = [];
  for (const [i, c] of cas.entries()) {
    const page = pages[i]!;
    await c.faire();
    const depart = enregistre;
    const seule = c.apres(page).then(() => (Date.now() - depart) / 1000);
    seule.catch(() => {});
    // Une page ouverte juste après, avec le même cache de navigateur.
    const neuve = await clientes.newPage();
    const debut = Date.now();
    await neuve.goto(c.adresse);
    await c.apres(neuve);
    const ouverture = (Date.now() - debut) / 1000;
    await neuve.close();
    attentes.push(seule.then((s) => `${c.action} | page ouverte : ${s.toFixed(1)} s | page neuve : ${ouverture.toFixed(1)} s`));
  }
  for (const ligne of await Promise.all(attentes)) {
    console.log(`DÉLAI ${ligne}`);
    expect(Number(/ouverte : ([\d.]+)/.exec(ligne)![1])).toBeLessThanOrEqual(MAX / 1000);
  }
  for (const page of pages) {
    expect(await page.evaluate(() => (window as unknown as { intacte?: boolean }).intacte)).toBe(true);
    await page.close();
  }
  vendeuse.page.off('response', noter);
}

const fiche = (p: ProduitAdmin) => `/produit/${p.slug}`;
const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const article = (page: Page) => page.locator('main article');
const recherche = (nom: string) => `/boutique?q=${encodeURIComponent(nom)}`;
const carte = (page: Page, nom: string) => page.locator('main [data-carte]', { hasText: nom });
const jourDans = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

test.setTimeout(170_000);

test('articles : ajouter, nom, description, prix, photos, masquer, supprimer, remettre', async ({ context, vendeuse, problemes }) => {
  const { page: v, bouton } = vendeuse;
  const neuf = unique('Robe Neuve');
  const prefixe = unique('Direct');
  const creer = (nom: string) => vendeuse.article({ nom: `${prefixe} ${nom}`, prix: 15000 });
  const [nom, texte, prix, photo, masque, supprime] = [await creer('nom'), await creer('texte'), await creer('prix'), await creer('photo'), await creer('masque'), await creer('supprime')];
  const modifier = async (p: ProduitAdmin, etape: string, remplir: () => Promise<void>) => {
    await v.goto(`/admin/produits/${p.id}/modifier?etape=${etape}`);
    await remplir();
    await bouton('Enregistrer').click();
    await vendeuse.toast('est à jour');
  };
  await suivre(context, vendeuse, problemes, [
    {
      action: 'Article ajouté', adresse: '/boutique?tri=nouveautes', avant: (c) => expect(carte(c, neuf)).toHaveCount(0),
      faire: async () => {
        await v.goto('/admin/produits/nouveau');
        await v.locator('input[type=file]').setInputFiles(PHOTOS);
        await bouton('Continuer').click();
        await v.getByLabel('Nom', { exact: true }).fill(neuf);
        await bouton('Robes').click();
        await v.getByLabel('Prix (FCFA)').fill('20000');
        await bouton('Continuer').click();
        await bouton('M').click();
        await bouton('Publier').click();
        await vendeuse.toast(`${neuf} est en ligne`);
      },
      apres: (c) => expect(carte(c, neuf)).toContainText('20 000 FCFA'),
    },
    {
      action: 'Nom changé', adresse: fiche(nom), avant: (c) => expect(h1(c)).toHaveText(nom.nom),
      faire: () => modifier(nom, 'infos', () => v.getByLabel('Nom', { exact: true }).fill(`${prefixe} rebaptisée`)),
      apres: (c) => expect(h1(c)).toHaveText(`${prefixe} rebaptisée`),
    },
    {
      action: 'Description changée', adresse: fiche(texte), avant: (c) => expect(h1(c)).toBeVisible(),
      faire: () => modifier(texte, 'infos', () => v.getByLabel('Description').fill('Tissu léger, essai de la recette.')),
      apres: (c) => expect(article(c)).toContainText('Tissu léger, essai de la recette.'),
    },
    {
      action: 'Prix changé', adresse: fiche(prix), avant: (c) => expect(article(c)).toContainText('15 000 FCFA'),
      faire: () => modifier(prix, 'infos', () => v.getByLabel('Prix (FCFA)').fill('17500')),
      apres: (c) => expect(article(c)).toContainText('17 500 FCFA'),
    },
    {
      action: 'Photo retirée', adresse: fiche(photo), avant: (c) => expect(c.locator('[data-photo-fiche]').first()).toHaveAttribute('src', '/photos/awa1.jpg'),
      faire: () => modifier(photo, 'photos', () => v.getByRole('button', { name: 'Retirer la photo 1' }).click()),
      apres: (c) => expect(c.locator('[data-photo-fiche]').first()).toHaveAttribute('src', '/photos/awa2.jpg'),
    },
    {
      action: 'Article masqué (fiche ouverte)', adresse: fiche(masque), avant: (c) => expect(h1(c)).toHaveText(masque.nom),
      faire: async () => {
        await v.goto(`/admin/produits/${masque.id}`);
        await v.getByRole('button', { name: 'Masquer de la boutique' }).click();
        await vendeuse.toast('n’est plus en ligne');
      },
      apres: (c) => expect(c.locator('main')).toContainText('retiré de la boutique'),
    },
    {
      action: 'Article supprimé', adresse: recherche(supprime.nom), avant: (c) => expect(carte(c, supprime.nom)).toHaveCount(1),
      faire: async () => {
        await v.goto(`/admin/produits/${supprime.id}`);
        await v.getByRole('button', { name: 'Supprimer ce produit' }).click();
        await vendeuse.toast('est dans la corbeille');
      },
      apres: (c) => expect(carte(c, supprime.nom)).toHaveCount(0),
    },
  ]);
  await suivre(context, vendeuse, problemes, [
    {
      action: 'Article remis depuis la corbeille', adresse: fiche(supprime), avant: (c) => expect(c.locator('main')).toContainText('retiré de la boutique'),
      faire: async () => {
        await v.goto('/admin/produits/corbeille');
        await v.getByRole('button', { name: `Remettre ${supprime.nom}` }).click();
        await vendeuse.toast('est de retour');
        await v.goto(`/admin/produits/${supprime.id}`);
        await v.getByRole('button', { name: 'Remettre en ligne' }).click();
        await vendeuse.toast('est en ligne');
      },
      apres: (c) => expect(h1(c)).toHaveText(supprime.nom),
    },
  ]);
});

test('tailles, stock et promos', async ({ context, vendeuse, problemes }) => {
  const { page: v, bouton } = vendeuse;
  const prefixe = unique('Direct');
  const creer = (nom: string, plus = {}) => vendeuse.article({ nom: `${prefixe} ${nom}`, prix: 20000, stocks: { S: 5, M: 3 }, ...plus });
  const [ajoutee, retiree, vendue, finie, promo, fin, arret] = [
    await creer('ajoutee'), await creer('retiree'), await creer('vendue'), await creer('finie', { stocks: { M: 1 } }), await creer('promo'),
    await creer('fin', { prixPromo: 15000, promoFin: jourDans(4) }), await creer('arret', { prixPromo: 15000 }),
  ];
  const taille = (c: Page, t: string) => c.getByRole('group', { name: 'Taille' }).getByRole('button', { name: t, exact: true });
  const vendre = async (p: ProduitAdmin, t: string) => {
    await v.goto(`/admin/produits/${p.id}`);
    await v.getByRole('button', { name: `Vendu : une pièce en moins, taille ${t}` }).click();
    await vendeuse.toast('Vendu à');
  };
  const tailles = async (p: ProduitAdmin, t: string) => {
    await v.goto(`/admin/produits/${p.id}/modifier?etape=tailles`);
    await bouton(t).click();
    await bouton('Enregistrer').click();
    await vendeuse.toast('est à jour');
  };
  const reglerPromo = async (p: ProduitAdmin, faire: () => Promise<void>) => {
    await v.goto('/admin/promos');
    await v.getByRole('link', { name: new RegExp(p.nom) }).click();
    await faire();
  };
  const dit = (n: number) => new Date(`${jourDans(n)}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  await suivre(context, vendeuse, problemes, [
    { action: 'Taille ajoutée', adresse: fiche(ajoutee), avant: (c) => expect(taille(c, 'S')).toBeVisible(), faire: () => tailles(ajoutee, 'L'), apres: (c) => expect(taille(c, 'L')).toBeVisible() },
    {
      action: 'Taille retirée', adresse: fiche(retiree), avant: (c) => expect(taille(c, 'M')).toBeVisible(), faire: () => tailles(retiree, 'M'),
      apres: async (c) => { await expect(taille(c, 'S')).toBeVisible(); await expect(taille(c, 'M')).toHaveCount(0); },
    },
    {
      action: 'Stock changé (« Plus que 2 »)', adresse: fiche(vendue), avant: async (c) => { await taille(c, 'M').click(); await expect(c.locator('#reste')).toHaveText(''); }, faire: () => vendre(vendue, 'M'),
      // Sa taille reste choisie : on ne la retouche que sur une page neuve.
      apres: async (c) => { if (await taille(c, 'M').getAttribute('aria-pressed') !== 'true') await taille(c, 'M').click(); await expect(c.locator('#reste')).toHaveText('Plus que 2'); },
    },
    { action: 'Stock à 0 (« Sold out »)', adresse: recherche(finie.nom), avant: (c) => expect(carte(c, finie.nom)).not.toContainText('Sold out'), faire: () => vendre(finie, 'M'), apres: (c) => expect(carte(c, finie.nom)).toContainText('Sold out') },
    {
      action: 'Promo ajoutée', adresse: fiche(promo), avant: (c) => expect(article(c)).not.toContainText('−30 %'),
      faire: async () => {
        await v.goto('/admin/promos');
        await v.getByRole('link', { name: 'Faire une promo' }).click();
        await v.getByRole('button', { name: '−30 %' }).click();
        await v.getByLabel('Dernier jour').fill(jourDans(5));
        await v.getByRole('checkbox', { name: new RegExp(promo.nom) }).check();
        await v.getByRole('button', { name: /^Mettre .*en promo$/ }).click();
        await vendeuse.toast('14\u202f000');
      },
      apres: async (c) => { await expect(article(c)).toContainText('14 000 FCFA'); await expect(article(c)).toContainText(`Jusqu’au ${dit(5)}`); },
    },
    {
      action: 'Date de fin de promo changée', adresse: fiche(fin), avant: (c) => expect(article(c)).toContainText(`Jusqu’au ${dit(4)}`),
      faire: () => reglerPromo(fin, async () => {
        await v.getByLabel('Dernier jour').fill(jourDans(9));
        await v.getByRole('button', { name: 'Enregistrer' }).click();
        await vendeuse.toast(fin.nom);
      }),
      apres: (c) => expect(article(c)).toContainText(`Jusqu’au ${dit(9)}`),
    },
    {
      action: 'Promo retirée', adresse: `/promos?q=${encodeURIComponent(arret.nom)}`, avant: (c) => expect(carte(c, arret.nom)).toHaveCount(1),
      faire: () => reglerPromo(arret, async () => {
        await v.getByRole('button', { name: 'Arrêter la promo' }).click();
        await vendeuse.toast('Le prix revient');
      }),
      apres: (c) => expect(carte(c, arret.nom)).toHaveCount(0),
    },
  ]);
});

test('fin d’une promo : les pages ouvertes et le panier retrouvent l’ancien prix tout seuls', async ({ context, page, vendeuse, problemes }) => {
  const p = await vendeuse.article({ nom: unique('Promo finissante'), prix: 20000, prixPromo: 15000, promoFin: jourDans(0) });
  const enPromo = (c: Page) => c.getByRole('list', { name: 'Articles en promo' }).getByRole('link', { name: new RegExp(p.nom) });
  await ajouter(page, p);
  await ouvrirPanier(page);
  await expect(tiroir(page)).toContainText('15 000 FCFA');
  const ouvrir = async (adresse: string) => { const c = await context.newPage(); surveiller(c, problemes); await c.goto(adresse); return c; };
  const [accueil, promos, detail] = [await ouvrir('/'), await ouvrir(`/promos?q=${encodeURIComponent(p.nom)}`), await ouvrir(fiche(p))];
  await expect(enPromo(accueil)).toHaveCount(1);
  await expect(carte(promos, p.nom)).toHaveCount(1);
  await expect(article(detail)).toContainText('15 000 FCFA');
  // Minuit arrive dans deux secondes. Personne ne touche à rien : une autre visiteuse lit la boutique, comme d'habitude.
  await enBase(`UPDATE products SET promo_fin = '${new Date(Date.now() + 2000).toISOString().slice(0, -1)}' WHERE id = '${p.id}'`);
  await vendeuse.page.request.get(`/api/products/${p.slug}`);
  // Chaque page redemande quand elle est regardée.
  for (const [c, vu] of [[accueil, () => expect(enPromo(accueil)).toHaveCount(0)], [promos, () => expect(carte(promos, p.nom)).toHaveCount(0)], [detail, () => expect(article(detail)).toContainText('20 000 FCFA')]] as [Page, () => Promise<void>][]) { await c.bringToFront(); await vu(); }
  await expect(article(detail)).not.toContainText('15 000 FCFA');
  await expect(h1(detail)).toHaveText(p.nom);
  // Dans le panier déjà ouvert, elle le lit avant de commander.
  await page.bringToFront();
  await expect(tiroir(page)).toContainText('Un prix a changé.');
  await expect(tiroir(page)).toContainText('Nouveau prix : 20 000 FCFA, au lieu de 15 000 FCFA');
});

test('catégories, avis et page À propos', async ({ context, vendeuse, problemes }) => {
  const { page: v, bouton } = vendeuse;
  const creer = (nom: string) => vendeuse.api<CategorieAdmin>('POST', '/categories', { nom });
  const neuve = unique('Boubous');
  const [renommee, supprimee, basse, haute] = [await creer(unique('Ancien')), await creer(unique('Partie')), await creer(unique('Haute')), await creer(unique('Basse'))];
  const [illustree, depouillee] = [await creer(unique('Voiles')), await creer(unique('Pagnes'))];
  await vendeuse.api('PATCH', `/categories/${depouillee.id}`, { imageId: '/photos/rouge1.jpg' });
  await vendeuse.article({ nom: unique('Pagne'), prix: 9000, categorieId: depouillee.id });
  const ligneNoire = (c: Page, nom: string) => c.getByRole('region', { name: 'Catégories' }).getByRole('link', { name: new RegExp(nom) });
  const [nouveauNom, client, echanges] = [unique('Nouveau'), unique('Essai Awa'), unique('Sous 3 jours, essai')];
  const puce = (c: Page, nom: string) => c.getByRole('group', { name: 'Catégories' }).getByRole('button', { name: new RegExp(nom) });
  const rangs = (c: Page) => c.getByRole('group', { name: 'Catégories' }).getByRole('button').evaluateAll((l, noms) => noms.map((n) => l.findIndex((b) => b.textContent!.includes(n))), [basse.nom, haute.nom]);
  await suivre(context, vendeuse, problemes, [
    {
      action: 'Catégorie créée', adresse: '/boutique', avant: (c) => expect(puce(c, neuve)).toHaveCount(0),
      faire: async () => { await v.goto('/admin/categories'); await v.getByLabel('Nouvelle catégorie').fill(neuve); await v.getByRole('button', { name: 'Ajouter' }).click(); await vendeuse.toast(neuve); },
      apres: (c) => expect(puce(c, neuve)).toBeAttached(),
    },
    {
      action: 'Photo de catégorie choisie', adresse: '/', avant: async (c) => { await expect(ligneNoire(c, illustree.nom)).toBeAttached(); await expect(ligneNoire(c, illustree.nom).locator('img')).toHaveCount(0); },
      faire: async () => {
        await v.goto(`/admin/categories/${illustree.id}`);
        await v.getByLabel('Choisir une photo').setInputFiles(PHOTOS[0]!);
        await v.getByRole('button', { name: 'Enregistrer' }).click();
        await vendeuse.toast('est à jour');
      },
      // Elle n'a aucun article : la photo et « Bientôt » se voient ensemble.
      apres: async (c) => { await expect(ligneNoire(c, illustree.nom).locator('img')).toHaveAttribute('src', /res\.cloudinary\.com/); await expect(ligneNoire(c, illustree.nom)).toContainText('Bientôt'); },
    },
    {
      action: 'Photo de catégorie retirée', adresse: '/', avant: (c) => expect(ligneNoire(c, depouillee.nom).locator('img')).toHaveCount(1),
      faire: async () => {
        await v.goto(`/admin/categories/${depouillee.id}`);
        await v.getByRole('button', { name: 'Retirer la photo' }).click();
        await v.getByRole('button', { name: 'Enregistrer' }).click();
        await vendeuse.toast('est à jour');
      },
      // Son article a une photo : elle ne prend pas la place.
      apres: async (c) => { await expect(ligneNoire(c, depouillee.nom)).toBeAttached(); await expect(ligneNoire(c, depouillee.nom).locator('img')).toHaveCount(0); },
    },
    {
      action: 'Catégorie renommée', adresse: '/boutique', avant: (c) => expect(puce(c, renommee.nom)).toBeAttached(),
      faire: async () => { await v.goto(`/admin/categories/${renommee.id}`); await v.getByLabel('Nom de la catégorie').fill(nouveauNom); await v.getByRole('button', { name: 'Enregistrer' }).click(); await vendeuse.toast('Catégorie renommée'); },
      apres: (c) => expect(puce(c, nouveauNom)).toBeAttached(),
    },
    {
      action: 'Ordre des catégories changé', adresse: '/boutique', avant: async (c) => { await expect(puce(c, haute.nom)).toBeAttached(); const [a, b] = await rangs(c); expect(a).toBeLessThan(b!); },
      faire: async () => { await v.goto('/admin/categories'); await v.getByRole('button', { name: `Monter ${haute.nom}` }).click(); await vendeuse.toast('monte d’une place'); },
      apres: (c) => expect.poll(async () => { const [a, b] = await rangs(c); return b! >= 0 && b! < a!; }, { intervals: [100] }).toBe(true),
    },
    {
      action: 'Catégorie supprimée', adresse: '/boutique', avant: (c) => expect(puce(c, supprimee.nom)).toBeAttached(),
      faire: async () => { await v.goto(`/admin/categories/${supprimee.id}`); await v.getByRole('button', { name: /supprimer/i }).last().click(); await vendeuse.toast('supprimée'); },
      apres: async (c) => { await expect(puce(c, 'Robes')).toBeAttached(); await expect(puce(c, supprimee.nom)).toHaveCount(0); },
    },
    {
      action: 'Avis publié', adresse: '/', avant: (c) => expect(c.locator('footer')).toBeAttached(),
      faire: async () => {
        await v.goto('/admin/temoignages/nouveau');
        await v.getByLabel('Son nom').fill(client);
        await v.getByLabel('Son message').fill('Essai de la recette, en direct.');
        await v.getByLabel('La cliente est d’accord pour l’afficher').check();
        await bouton('Publier').click();
        await vendeuse.toast('Avis publié');
      },
      apres: (c) => expect(c.getByRole('group', { name: 'Avis des clientes' })).toContainText(client),
    },
    {
      action: 'Page À propos changée', adresse: '/a-propos', avant: (c) => expect(c.locator('main')).not.toContainText(echanges),
      faire: async () => { await v.goto('/admin/apropos'); await v.getByLabel('Échanges et retours').fill(echanges); await v.getByRole('button', { name: 'Enregistrer' }).click(); await vendeuse.toast('Votre page À propos est à jour'); },
      apres: (c) => expect(c.locator('main')).toContainText(echanges),
    },
  ]);
});

/** Ces réglages valent pour tout le site : remis comme avant, même si l'essai échoue. */
async function avecReglages(vendeuse: EspaceVendeuse, essai: () => Promise<void>): Promise<void> {
  const { accueil, apropos, numeroWhatsapp, numeroPaiement, lienWave } = await vendeuse.api<ReglagesAdmin>('GET', '/settings');
  try { await essai(); } finally {
    await vendeuse.api('PATCH', '/settings', { accueil, apropos, numeroWhatsapp, numeroPaiement, lienWave, motDePasse: VENDEUSE.motDePasse });
  }
}

test('accueil et réglages : duos, vidéos, photo de Gnagna, WhatsApp, Wave et Orange Money', async ({ context, vendeuse, problemes }) => {
  const { page: v } = vendeuse;
  const [rouge, marine, commande] = [await vendeuse.article({ nom: unique('Duo rouge'), prix: 9000 }), await vendeuse.article({ nom: unique('Duo marine'), prix: 8000 }), await vendeuse.article({ nom: unique('Payée'), prix: 7000 })];
  await avecReglages(vendeuse, async () => {
    const { accueil } = await vendeuse.api<{ accueil: AccueilAdmin }>('GET', '/settings');
    await vendeuse.api('PATCH', '/settings', { accueil: { ...accueil, videos: [], aDeux: { ...accueil.aDeux, visible: true, duos: [] } } });
    const enregistrer = async (dit: string) => { await v.getByRole('button', { name: 'Enregistrer' }).click(); await vendeuse.toast(dit); };
    const proteger = async (champ: string, valeur: string) => {
      await v.goto('/admin/reglages');
      await v.getByLabel(champ).fill(valeur);
      await v.getByRole('button', { name: 'Enregistrer' }).click();
      const panneau = v.getByRole('dialog', { name: 'C’est bien vous ?' });
      await panneau.getByLabel('Mot de passe', { exact: true }).fill(VENDEUSE.motDePasse);
      await panneau.getByRole('button', { name: 'Confirmer' }).click();
      await vendeuse.toast('Réglages enregistrés');
    };
    const portrait = (c: Page) => c.locator('main img[src*="res.cloudinary.com"]').first();
    await suivre(context, vendeuse, problemes, [
      {
        action: 'Duo ajouté', adresse: '/', avant: async (c) => { await expect(c.locator('footer')).toBeAttached(); await expect(c.getByText('Entre sœurs')).toHaveCount(0); },
        faire: async () => {
          await v.goto('/admin/reglages/accueil');
          await v.getByRole('button', { name: 'Ajouter un duo' }).click();
          await v.getByLabel('Nom du duo 1').fill('Entre sœurs');
          await v.getByLabel('Article 1').selectOption(rouge.id);
          await v.getByLabel('Article 2').selectOption(marine.id);
          await enregistrer('L’accueil est à jour');
        },
        apres: (c) => expect(c.getByText('Entre sœurs')).toBeAttached(),
      },
      {
        action: 'Vidéo du haut changée', adresse: '/', avant: (c) => expect(c.locator('[aria-label="Vidéos des collections"] video')).toHaveCount(3),
        faire: async () => { await v.goto('/admin/reglages/accueil'); await v.getByLabel('Ajouter une vidéo').setInputFiles('apps/web/public/videos/v1.mp4'); await expect(v.getByRole('listitem', { name: /^Vidéo/ })).toHaveCount(1); await enregistrer('L’accueil est à jour'); },
        apres: async (c) => { const videos = c.locator('[aria-label="Vidéos des collections"] video'); await expect(videos).toHaveCount(1); await expect(videos).toHaveAttribute('src', /res\.cloudinary\.com/); },
      },
      {
        action: 'Photo de Gnagna changée', adresse: '/a-propos', avant: (c) => expect(portrait(c)).toHaveCount(0),
        faire: async () => { await v.goto('/admin/apropos'); await v.getByLabel(/^(Changer la|Choisir une) photo/).setInputFiles(PHOTOS[0]!); await enregistrer('Votre page À propos est à jour'); },
        apres: (c) => expect(portrait(c)).toBeAttached(),
      },
      {
        action: 'Numéro WhatsApp changé', adresse: '/a-propos', avant: (c) => expect(c.locator('footer a[href*="wa.me/221783655983"]').first()).toBeAttached(),
        faire: () => proteger('Numéro WhatsApp', '77 000 11 22'),
        apres: (c) => expect(c.locator('footer a[href*="wa.me/221770001122"]').first()).toBeAttached(),
      },
    ]);
    // Wave et Orange Money se voient au moment de payer : la commande est déjà en attente sur le téléphone de la cliente.
    const attendre = async (moyen: 'WAVE' | 'ORANGE_MONEY') => {
      const c = await context.newPage();
      const { reference, jeton } = await commandeDirecte(c, commande, unique('Fatou'), { paiement: moyen });
      return { c, lire: async () => (await (await c.request.get(`/api/orders/${reference}`, { headers: { 'X-Jeton': jeton } })).json() as { paiement: { mode: string; url?: string; numero?: string } }).paiement };
    };
    for (const [moyen, champ, valeur, preuve] of [['WAVE', 'Lien Wave Business', 'https://pay.wave.com/m/M_recette', 'M_recette'], ['ORANGE_MONEY', 'Numéro Wave et Orange Money', '76 000 33 44', '76']] as const) {
      const { c, lire } = await attendre(moyen);
      expect(JSON.stringify(await lire())).not.toContain('recette');
      await proteger(champ, valeur);
      const debut = Date.now();
      expect(JSON.stringify(await lire())).toContain(preuve);
      console.log(`DÉLAI ${champ} | prochaine demande de paiement : ${((Date.now() - debut) / 1000).toFixed(1)} s`);
      await c.close();
    }
  });
});

test('le panier ouvert suit : prix, stock et article retiré se disent avant de commander, et la saisie reste', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000, stocks: { M: 4 } });
  const jupe = await vendeuse.article({ nom: unique('Jupe'), prix: 5000 });
  const prenom = unique('Awa');
  await ajouter(page, robe);
  await ajouter(page, jupe);
  await ouvrirPanier(page);
  await tiroir(page).getByRole('button', { name: 'Commander sur WhatsApp' }).click();
  await tiroir(page).getByLabel('Prénom').fill(prenom);
  await vendeuse.api('PATCH', `/products/${robe.id}`, { prix: 17000 });
  // Elle écrit encore : le message arrive au-dessus, sans rien effacer ni lui prendre le clavier.
  await tiroir(page).getByLabel('Quartier').pressSequentially('Mermoz');
  const alerte = tiroir(page).getByRole('alert');
  await expect(alerte).toContainText('Un prix a changé.');
  await expect(tiroir(page).getByLabel('Prénom')).toHaveValue(prenom);
  await expect(tiroir(page).getByLabel('Quartier')).toHaveValue('Mermoz');
  await expect(tiroir(page).getByLabel('Quartier')).toBeFocused();
  await tiroir(page).getByLabel('Téléphone').fill('77 123 45 67');
  await tiroir(page).getByRole('button', { name: 'Continuer' }).click();
  const panier = page.getByRole('dialog', { name: 'Votre panier' });
  await expect(panier).toContainText('Nouveau prix : 17 000 FCFA, au lieu de 15 000 FCFA');
  await expect(panier.getByTestId('total')).toHaveText('22 000 FCFA');
  await panier.getByRole('button', { name: 'Commander sur WhatsApp' }).click();
  await expect(alerte).toHaveCount(0);
  await tiroir(page).getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByRole('dialog', { name: 'Paiement' })).toBeVisible();
  // Un article disparaît juste avant le paiement : rien ne part sans repasser par le panier.
  await vendeuse.api('DELETE', `/products/${jupe.id}`);
  await expect(alerte).toContainText('Un article n’est plus en vente.');
  await commanderWhatsApp(page);
  await expect(panier).toContainText('Un article n’est plus en vente.');
  await expect(panier.getByTestId('total')).toHaveText('17 000 FCFA');
  expect(await vendeuse.commandes(prenom)).toHaveLength(0);
  await panier.getByRole('button', { name: 'Commander sur WhatsApp' }).click();
  await tiroir(page).getByRole('button', { name: 'Continuer' }).click();
  await commanderWhatsApp(page);
  await page.waitForURL('https://wa.me/**');
  expect((await vendeuse.commandes(prenom))[0]).toMatchObject({ total: 17000 });
});

test('changer de page montre le changement tout de suite, et une page cachée ne demande rien', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  await page.goto(recherche(robe.nom));
  await expect(carte(page, robe.nom)).toContainText('15 000 FCFA');
  await vendeuse.api('PATCH', `/products/${robe.id}`, { prix: 16000 });
  await carte(page, robe.nom).click();
  await attendu(article(page)).toContainText('16 000 FCFA', { timeout: 3000 });

  // Le journal des visites part au moment où la page se cache : il ne lit rien.
  const vues: string[] = [];
  page.on('request', (r) => { const { pathname } = new URL(r.url()); if (pathname.startsWith('/api/') && pathname !== '/api/events') vues.push(pathname); });
  const cacher = (oui: boolean) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, oui);
  // La relecture demandée par le changement de page finit d'abord.
  await page.waitForTimeout(1500);
  vues.length = 0;
  await cacher(true);
  await vendeuse.api('PATCH', `/products/${robe.id}`, { prix: 18000 });
  await page.waitForTimeout(17_000);
  attendu(vues).toEqual([]);
  await cacher(false);
  await attendu(article(page)).toContainText('18 000 FCFA', { timeout: 3000 });
  // Rien ne change : seul le petit numéro est redemandé.
  await page.waitForTimeout(1000);
  vues.length = 0;
  await page.waitForTimeout(16_000);
  attendu(vues.filter((x) => x !== '/api/version')).toEqual([]);
  attendu(vues).toContain('/api/version');
});

test('sans réseau, « enregistré » ne s’affiche jamais, et rien de la saisie n’est perdu', async ({ vendeuse, page, problemes }) => {
  const { page: v } = vendeuse;
  const texte = unique('Essai hors ligne');
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  await v.goto('/admin/apropos');
  await v.getByLabel('Échanges et retours').fill(texte);
  await v.context().setOffline(true);
  await v.getByRole('button', { name: 'Enregistrer' }).click();
  await vendeuse.toast('Pas de connexion');
  await expect(v.getByRole('status', { name: 'Messages' })).not.toContainText('à jour');
  await expect(v.getByLabel('Échanges et retours')).toHaveValue(texte);
  await v.context().setOffline(false);
  await v.goto(`/admin/produits/${robe.id}/modifier?etape=infos`);
  await v.getByLabel('Prix (FCFA)').fill('19000');
  // Le serveur tombe en panne : même règle.
  await v.route(`**/api/admin/products/${robe.id}`, (r) => (r.request().method() === 'PATCH' ? r.fulfill({ status: 500, json: { erreur: { code: 'ERREUR_SERVEUR', message: 'Un problème est survenu. Réessayez dans un instant.' } } }) : r.fallback()));
  await vendeuse.bouton('Enregistrer').click();
  await vendeuse.toast('Un problème est survenu');
  await expect(v.getByLabel('Prix (FCFA)')).toHaveValue('19000');
  expect((await (await page.request.get(`/api/products/${robe.slug}`)).json() as { prix: number }).prix).toBe(15000);
  await v.unroute(`**/api/admin/products/${robe.id}`);
  // La panne est voulue : son message dans la console aussi.
  problemes.splice(0, problemes.length, ...problemes.filter((p) => !p.includes('status of 500')));
  await vendeuse.bouton('Enregistrer').click();
  await vendeuse.toast('est à jour');
  expect((await (await page.request.get(`/api/products/${robe.slug}`)).json() as { prix: number }).prix).toBe(19000);
});

test('session finie pendant la saisie : après la connexion, le texte est encore là', async ({ vendeuse }) => {
  const { page: v } = vendeuse;
  const texte = unique('Essai de session');
  await v.goto('/admin/apropos');
  await v.getByLabel('Échanges et retours').fill(texte);
  await v.context().clearCookies();
  await v.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(v.getByRole('heading', { name: 'Espace vendeuse' })).toBeVisible();
  await v.getByLabel('E-mail').fill(VENDEUSE.email);
  await v.getByLabel('Mot de passe', { exact: true }).fill(VENDEUSE.motDePasse);
  await v.getByRole('button', { name: 'Se connecter' }).click();
  await expect(v.getByLabel('Échanges et retours')).toBeVisible();
  await expect(v.getByLabel('Échanges et retours')).toHaveValue(texte);
});
