import { avecEtat, expect, sansDebordement, test } from './outils';

test('les conditions s’ouvrent depuis le pied de page et disent l’essentiel', async ({ page }) => {
  await page.goto('/boutique');
  await page.locator('footer').getByRole('link', { name: 'Conditions et confidentialité' }).click();
  await expect(page).toHaveURL('/conditions');
  // La page quittée reste en copie le temps de la transition.
  await expect(page.getByTestId('transition')).toBeEmpty();
  await expect(page).toHaveTitle('Conditions et confidentialité | Gnagnista Collection');
  const texte = page.locator('#contenu');
  await expect(texte.getByRole('heading', { level: 1, name: 'Conditions et confidentialité' })).toBeVisible();
  await expect(texte.getByRole('heading', { level: 2 })).toHaveText(['Commander', 'Payer', 'Livraison', 'Échanges et remboursements', 'Vos informations', 'Nous écrire']);
  await expect(texte).toContainText('la boutique de Gnagna Diouf, à Thiaroye.');
  await expect(texte).toContainText('Au Sénégal, comptez moins de 24 heures après la confirmation.');
  await expect(texte).toContainText('Le prix de la livraison est fixé par le livreur, selon l’endroit.');
  await expect(texte).toContainText('Vous pouvez aussi venir chercher votre commande à Thiaroye, sur rendez-vous.');
  await expect(texte).toContainText('votre prénom, votre numéro de téléphone, votre quartier ou votre ville');
  await expect(texte).toContainText('Votre numéro sert seulement à suivre votre commande.');
  await expect(texte).not.toContainText('Dakar');
  await expect(texte.getByRole('link', { name: '+221 78 365 59 83' })).toHaveAttribute('href', 'https://wa.me/221783655983');
  await sansDebordement(page);
});

test('le refus du suivi se fait aussi depuis les conditions', async ({ page }) => {
  await page.goto('/conditions');
  const texte = page.locator('#contenu');
  await expect(texte).toContainText('les recherches, les ajouts au panier et le site d’où vous venez. Votre visite est rangée sous un numéro, sans votre nom. Si vous commandez, elle est reliée à votre commande pendant 30 jours.');
  await texte.getByRole('button', { name: 'Refuser le suivi' }).click();
  await expect(texte).toContainText('Vos visites ne sont pas comptées.');
  await expect(page.locator('footer').getByRole('button', { name: 'Accepter le suivi' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('gc-suivi'))).toBe('non');
});

test('sans retrait sur place, les conditions n’en parlent pas', async ({ page }) => {
  await avecEtat(page, (e) => { e.reglages.apropos.retrait = ''; });
  await page.goto('/conditions');
  await expect(page.locator('#contenu').getByRole('link', { name: /221/ })).toBeVisible();
  await expect(page.locator('#contenu')).not.toContainText('venir chercher');
});

test('le site a son icône et peut s’ajouter à l’écran d’accueil', async ({ page, request }) => {
  await page.goto('/conditions');
  const adresse = await page.locator('link[rel=manifest]').getAttribute('href');
  const manifeste = await (await request.get(adresse!)).json() as { name: string; icons: { src: string; sizes: string }[] };
  expect(manifeste.name).toBe('Gnagnista Collection');
  const icones = [...manifeste.icons.map((i) => i.src), ...await page.locator('link[rel=icon], link[rel=apple-touch-icon]').evaluateAll((l) => l.map((x) => x.getAttribute('href')!))];
  expect(icones).toHaveLength(6);
  for (const icone of icones) {
    const reponse = await request.get(icone);
    expect(reponse.headers()['content-type'], icone).toBe('image/png');
  }
});
