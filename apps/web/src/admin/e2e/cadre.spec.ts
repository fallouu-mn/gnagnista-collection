import { capture, commande, expect, ouvrir, test, titre, toastDit, verifierEcran } from './outils';

test('la connexion signale les champs, refuse un mauvais mot de passe, puis ouvre l’accueil', async ({ page }) => {
  await ouvrir(page, '/admin', (e) => { e.connectee = null; });
  await titre(page, 'Espace vendeuse');
  await expect(page.getByText('Vous n’avez pas besoin de compte')).toBeVisible();
  await expect(page.getByText(/créer un compte/i)).toHaveCount(0);
  await verifierEcran(page);
  await capture(page, '01-connexion');

  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('Écrivez votre adresse e-mail.')).toBeVisible();
  await expect(page.getByLabel('E-mail')).toBeFocused();
  await page.getByLabel('E-mail').fill('gnagna@exemple.test');
  const mdp = page.getByRole('textbox', { name: 'Mot de passe' });
  await mdp.fill('faux');
  await page.getByRole('button', { name: 'Voir le mot de passe' }).click();
  await expect(mdp).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('E-mail ou mot de passe incorrect.')).toBeVisible();

  await mdp.fill('exemple');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await titre(page, 'Bonjour Gnagna');
  expect(await page.evaluate(() => localStorage.getItem('gc-vendeuse'))).toBe('1');
});

test('une adresse de l’admin demande la connexion, puis s’ouvre au même endroit', async ({ page }) => {
  await ouvrir(page, '/admin/plus', (e) => { e.connectee = null; });
  await page.getByLabel('E-mail').fill('gnagna@exemple.test');
  await page.getByRole('textbox', { name: 'Mot de passe' }).fill('exemple');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await titre(page, 'Plus');
});

test('l’accueil montre le travail du jour', async ({ page }) => {
  await ouvrir(page, '/admin', (e) => { e.commandes = [commande({ reference: 'GNA-0051' }), commande({ statut: 'A_VERIFIER', paiement: 'WAVE', prenom: 'Awa' }), commande({ reference: 'GNA-0049', statut: 'LIVREE', prenom: 'Khady' })]; });
  await titre(page, 'Bonjour Gnagna');
  await expect(page.getByRole('link', { name: /Awa, Mermoz.*À vérifier/ })).toBeVisible();
  await expect(page.getByText('Khady')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Commandes, 2 commandes à traiter' })).toBeVisible();
  await expect(page.getByText('3 informations à compléter')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Promos en cours' })).toBeVisible();
  await verifierEcran(page);
  await capture(page, '01-accueil', true);
});

test('se déconnecter efface la marque et ramène à la boutique', async ({ page }) => {
  await ouvrir(page, '/admin');
  await page.getByRole('link', { name: 'Plus' }).click();
  await titre(page, 'Plus');
  await expect(page.getByRole('link', { name: 'Voir ma boutique' })).toHaveAttribute('href', '/');
  await verifierEcran(page);
  await capture(page, '01-plus');
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await toastDit(page, 'Vous êtes déconnectée');
  await expect(page).toHaveURL('/');
  expect(await page.evaluate(() => localStorage.getItem('gc-vendeuse'))).toBeNull();
  await page.goto('/admin');
  await titre(page, 'Espace vendeuse');
});

test('la cloche compte les alertes, et une alerte lue perd son point', async ({ page }) => {
  await ouvrir(page, '/admin', (e) => { e.commandes = [commande()]; });
  const cloche = page.getByRole('link', { name: /^Alertes, \d+ nouvelles/ });
  await cloche.click();
  await titre(page, 'Alertes');
  const ligne = page.getByRole('link', { name: /Nouvelle commande GNA-0050/ });
  await expect(ligne).toContainText('Nouveau');
  await verifierEcran(page);
  await capture(page, '01-alertes');
  await page.getByRole('button', { name: 'Tout marquer comme lu' }).click();
  await expect(ligne).not.toContainText('Nouveau');
  await page.getByRole('button', { name: 'Retour' }).click();
  await titre(page, 'Bonjour Gnagna');
  await expect(page.getByRole('link', { name: 'Alertes', exact: true })).toBeVisible();
});

test('une commande passée pendant le travail glisse à l’écran en 30 secondes au plus', async ({ page }) => {
  test.skip(!!process.env.ADMIN_URL, 'Ce test importe le code source : il demande le serveur de développement.');
  await page.clock.install();
  await ouvrir(page, '/admin/plus');
  await page.clock.runFor(1000);
  await titre(page, 'Plus');
  // Une cliente commande depuis la boutique, dans la même base d'exemple.
  await page.evaluate(async () => {
    const chemin = '/src/donnees/boutique.ts';
    const { boutique } = await import(chemin);
    void boutique.creerCommande({ lignes: [{ varianteId: 'ex-rouge-m', quantite: 1 }], prenom: 'Fatou', mode: 'RETRAIT', paiement: null, totalVu: 20000 });
  });
  await page.clock.runFor(31_000);
  await toastDit(page, 'Nouvelle commande GNA-0060');
});
