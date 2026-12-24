import { ajouter, commandeDirecte, expect, jusquAuPaiement, messageOuvert, test, tiroir, unique } from './outils';
import { VENDEUSE } from './acces';

// Ces tests changent les réglages de paiement : l'un après l'autre.
test.describe.configure({ mode: 'serial' });

for (const { moyen, code } of [{ moyen: 'Wave', code: 'WAVE' }, { moyen: 'Orange Money', code: 'ORANGE_MONEY' }]) {
  test(`${moyen} : le panneau revient, « J’ai payé » réserve, « Pas reçu » rend le stock`, async ({ page, vendeuse }) => {
    const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
    const prenom = unique('Awa');
    await ajouter(page, robe);
    await jusquAuPaiement(page, prenom);
    await tiroir(page).getByRole('button', { name: `Payer avec ${moyen}` }).click();
    const panneau = page.getByRole('dialog', { name: `Paiement par ${moyen}` });
    await expect(panneau).toContainText('15 000 FCFA');
    await expect(panneau).toContainText('78 365 59 83');
    await expect(panneau).toContainText('Gnagna Diouf');
    expect(await vendeuse.stock(robe)).toBe(5);
    // Elle quitte le site pour payer, puis revient.
    await page.goto('about:blank');
    await page.goto('/');
    await expect(panneau).toBeVisible();
    await panneau.getByRole('button', { name: 'J’ai payé, envoyer ma capture' }).click();
    await page.waitForURL('https://wa.me/**');
    expect(messageOuvert(page)).toContain(`*Payé par ${moyen}*`);
    expect(await vendeuse.stock(robe)).toBe(4);
    const [commande] = await vendeuse.commandes(prenom);
    expect(commande).toMatchObject({ statut: 'A_VERIFIER', paiement: code, total: 15000 });

    await vendeuse.page.goto(`/admin/commandes/${commande!.id}`);
    await expect(vendeuse.page.getByRole('region', { name: 'Paiement à vérifier' })).toContainText('15 000 FCFA');
    await vendeuse.bouton('Pas reçu').click();
    await vendeuse.toast('les articles reviennent en stock');
    expect(await vendeuse.stock(robe)).toBe(5);
  });
}

test('« Argent reçu » confirme et garde le stock retiré', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  const { reference, jeton } = await commandeDirecte(page, robe, unique('Coumba'), { paiement: 'WAVE' });
  for (let i = 0; i < 2; i++) expect((await page.request.post(`/api/orders/${reference}/capture`, { headers: { 'X-Jeton': jeton } })).status()).toBe(200);
  await vendeuse.page.goto('/admin/commandes');
  await vendeuse.page.getByRole('link', { name: new RegExp(reference) }).click();
  await vendeuse.bouton('Argent reçu').click();
  await vendeuse.toast(`${reference} : argent reçu, commande confirmée`);
  expect(await vendeuse.stock(robe)).toBe(4);
});

test('le lien Wave exige le mot de passe, puis ouvre l’app avec le montant exact', async ({ page, vendeuse }) => {
  const v = vendeuse.page;
  await v.goto('/admin/reglages');
  await v.getByLabel('Lien Wave Business').fill('https://pay.wave.com/m/essai/c/sn/');
  await v.getByRole('button', { name: 'Enregistrer' }).click();
  const panneau = v.getByRole('dialog', { name: 'C’est bien vous ?' });
  await panneau.getByLabel('Mot de passe', { exact: true }).fill('un-mauvais-mot-de-passe');
  await panneau.getByRole('button', { name: 'Confirmer' }).click();
  await expect(panneau.getByText('Mot de passe incorrect.')).toBeVisible();
  await panneau.getByLabel('Mot de passe', { exact: true }).fill(VENDEUSE.motDePasse);
  await panneau.getByRole('button', { name: 'Confirmer' }).click();
  await vendeuse.toast('Réglages enregistrés');

  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000, prixPromo: 12500 });
  await ajouter(page, robe);
  await jusquAuPaiement(page, unique('Fatou'));
  await tiroir(page).getByRole('button', { name: 'Payer avec Wave' }).click();
  await page.waitForURL('https://pay.wave.com/m/essai/c/sn/?amount=12500');

  await v.getByRole('status', { name: 'Messages' }).getByRole('button', { name: 'Annuler' }).click().catch(() => {});
});
