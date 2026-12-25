import type { Page } from '@playwright/test';
import { annuler, capture, commande, expect, ouvrir, test, titre, toastDit, verifierEcran } from './outils';

const liste = (page: Page) => page.getByRole('main').getByRole('link');
const bouton = (page: Page, name: string) => page.getByRole('main').getByRole('button', { name, exact: true });
const statut = (page: Page, nom: string) => expect(page.getByRole('main').getByText(nom, { exact: true }).first()).toBeVisible();
/** Le stock de l'ensemble rouge en M. */
const stock = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('gc-exemple')!) as { produits: { variantes: { id: string; stock: number }[] }[] }).produits.flatMap((p) => p.variantes).find((v) => v.id === 'ex-rouge-m')!.stock);

test('liste : à traiter d’abord, recherche et statuts', async ({ page }) => {
  await ouvrir(page, '/admin/commandes', (e) => {
    e.commandes = [
      commande({ reference: 'GNA-0055', prenom: 'Khady', quartier: 'Pikine', statut: 'CONFIRMEE' }),
      commande({ reference: 'GNA-0054', prenom: 'Aminata', quartier: 'Médina' }),
      commande({ reference: 'GNA-0053', prenom: 'Coumba', statut: 'PAIEMENT_ATTENDU', paiement: 'WAVE' }),
      commande({ reference: 'GNA-0052', prenom: 'Awa', mode: 'RETRAIT', quartier: null, statut: 'A_VERIFIER', paiement: 'ORANGE_MONEY' }),
      commande({ reference: 'GNA-0051', prenom: 'Sokhna', statut: 'LIVREE' }),
    ];
  });
  await titre(page, 'Commandes');
  await expect(liste(page)).toHaveText([/Awa, retrait sur place/, /Aminata, Médina/, /Khady/, /Sokhna/]);
  // Le logo dit le moyen choisi ; sans moyen choisi, rien ne s'affiche.
  await expect(liste(page).first().getByRole('img', { name: 'Orange Money' })).toBeVisible();
  await expect(page.getByRole('main').locator('img[src^="/paiement/"]')).toHaveCount(1);
  await verifierEcran(page);
  await capture(page, '05-commandes');
  await page.getByRole('button', { name: 'Confirmées' }).click();
  await expect(liste(page)).toHaveText([/Khady/]);
  await liste(page).first().click();
  await titre(page, 'GNA-0055');
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('button', { name: 'Confirmées' })).toHaveAttribute('aria-pressed', 'true');
  await expect(liste(page)).toHaveText([/Khady/]);

  await page.getByRole('button', { name: 'Paiement attendu' }).click();
  await expect(liste(page)).toHaveText([/Coumba/]);
  await page.getByRole('button', { name: 'Toutes' }).click();
  await page.getByRole('searchbox').fill('0054');
  await expect(liste(page)).toHaveText([/Aminata/]);
  // Une saisie rapide ne perd aucune lettre, et l'onglet remet la liste entière.
  await page.getByRole('searchbox').fill('');
  await page.getByRole('searchbox').pressSequentially('sokhna');
  await expect(page.getByRole('searchbox')).toHaveValue('sokhna');
  await expect(liste(page)).toHaveText([/Sokhna/]);
  await page.getByRole('navigation').getByRole('link', { name: /Commandes/ }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await expect(liste(page)).toHaveCount(4);
  await page.getByRole('searchbox').fill('Coumba');
  await expect(page.getByText('Regardez aussi dans « Paiement attendu ».')).toBeVisible();
});

test('à vérifier : le montant exact, puis « Argent reçu » ou « Pas reçu »', async ({ page }) => {
  await ouvrir(page, '/admin/commandes', (e) => {
    e.commandes = ['GNA-0052', 'GNA-0051'].map((reference) => commande({ reference, prenom: 'Awa', statut: 'A_VERIFIER', paiement: 'ORANGE_MONEY', retire: { [`${reference}-0`]: 1 } }));
  });
  const depart = await stock(page);
  await page.getByRole('link', { name: /GNA-0052/ }).click();
  const paiement = page.getByRole('region', { name: 'Paiement à vérifier' });
  await expect(paiement).toContainText('Orange Money');
  await expect(page.getByText('Paiement choisi : Orange Money').locator('xpath=..').locator('img')).toHaveAttribute('src', '/paiement/pay-om.webp');
  await expect(paiement).toContainText('20 000 FCFA');
  await expect(page.getByText('Une capture d’écran peut être fausse')).toBeVisible();
  await verifierEcran(page);
  await capture(page, '05-verifier');
  await bouton(page, 'Argent reçu').click();
  await toastDit(page, 'GNA-0052 : argent reçu, commande confirmée');
  await expect(page.getByRole('status', { name: 'Messages' }).getByRole('button', { name: 'Annuler' })).toHaveCount(0);
  await statut(page, 'Confirmée');
  expect(await stock(page)).toBe(depart);

  await page.getByRole('button', { name: 'Retour' }).click();
  await page.getByRole('link', { name: /GNA-0051/ }).click();
  await bouton(page, 'Pas reçu').click();
  await toastDit(page, 'les articles reviennent en stock');
  await statut(page, 'Annulée');
  expect(await stock(page)).toBe(depart + 1);
});

test('nouvelle : confirmer, annuler, livrer', async ({ page }) => {
  await ouvrir(page, '/admin/commandes/cmd-GNA-0050', (e) => { e.commandes = [commande()]; });
  await titre(page, 'GNA-0050');
  const depart = await stock(page);
  await capture(page, '05-commande');
  await bouton(page, 'Confirmer').click();
  await statut(page, 'Confirmée');
  expect(await stock(page)).toBe(depart - 1);
  await annuler(page);
  await statut(page, 'Nouvelle');
  expect(await stock(page)).toBe(depart);

  await bouton(page, 'Confirmer').click();
  await statut(page, 'Confirmée');
  await bouton(page, 'Annuler').click();
  await statut(page, 'Annulée');
  await annuler(page);
  await statut(page, 'Confirmée');
  expect(await stock(page)).toBe(depart - 1);
  await bouton(page, 'Livrée').click();
  await expect(page.getByRole('link', { name: 'Ajouter son avis' })).toBeVisible();
});

test('message non envoyé : « Envoi non confirmé », et un message prêt pour écrire à la cliente', async ({ page }) => {
  await ouvrir(page, '/admin/commandes', (e) => {
    e.commandes = [
      commande({ reference: 'GNA-0053', envoiConfirme: false }),
      commande({ reference: 'GNA-0052', prenom: 'Awa', telephone: '+33612345678', statut: 'A_VERIFIER', paiement: 'WAVE', envoiConfirme: false }),
      commande({ reference: 'GNA-0051', prenom: 'Khady' }),
      commande({ reference: 'GNA-0050', prenom: 'Coumba', statut: 'PAIEMENT_ATTENDU', paiement: 'ORANGE_MONEY', envoiConfirme: false }),
      commande({ reference: 'GNA-0049', prenom: 'Sokhna', telephone: null, statut: 'CONFIRMEE', envoiConfirme: false }),
    ];
  });
  await expect(liste(page).filter({ hasText: 'Envoi non confirmé' })).toHaveText([/GNA-0052/, /GNA-0053/]);
  const verifier = async (reference: string, numero: string, debut: string, contient: string, incertain: boolean) => {
    await page.goto(`/admin/commandes/cmd-${reference}`);
    await titre(page, reference);
    await expect(page.getByRole('main').getByText('Envoi non confirmé', { exact: true })).toHaveCount(incertain ? 1 : 0);
    const lien = page.getByRole('link', { name: 'Écrire à la cliente' });
    await expect(lien).toHaveAttribute('href', new RegExp(`^https://wa\\.me/${numero}\\?text=.*c%E2%80%99est%20Gnagna`));
    const texte = new URL((await lien.getAttribute('href'))!).searchParams.get('text')!;
    expect(texte).toContain(debut);
    expect(texte).toContain(contient);
    expect(texte).toContain(`*${reference}*, de 20 000 FCFA`);
  };
  await verifier('GNA-0053', '221771234567', 'Bonjour Fatou, c’est Gnagna, de Gnagnista Collection.', 'mais pas votre message WhatsApp', true);
  await verifierEcran(page);
  await capture(page, '05-non-envoye');
  await verifier('GNA-0052', '33612345678', 'Bonjour Awa', 'Pouvez-vous m’envoyer la capture ici', true);
  await verifier('GNA-0051', '221771234567', 'Bonjour Khady', 'au sujet de votre commande', false);
  await verifier('GNA-0050', '221771234567', 'Bonjour Coumba', 'attend votre paiement par Orange Money', false);
  await expect(page.getByRole('link', { name: 'Appeler Coumba au +221 77 123 45 67' })).toHaveAttribute('href', 'tel:+221771234567');
  // Une ancienne commande n'a pas de numéro.
  await page.goto('/admin/commandes/cmd-GNA-0049');
  await titre(page, 'GNA-0049');
  await expect(page.getByRole('link', { name: 'Écrire à la cliente' })).toHaveCount(0);
});

test('refus et liste vide', async ({ page }) => {
  await ouvrir(page, '/admin/commandes', (e) => {
    e.commandes = [commande({ lignes: [{ ...commande().lignes[0]!, quantite: 20 }], total: 400000 })];
  });
  await liste(page).first().click();
  await bouton(page, 'Confirmer').click();
  await toastDit(page, 'Ajustez le stock avant de confirmer.');
  await statut(page, 'Nouvelle');
  await page.goto('/admin/commandes?statut=ANNULEE');
  await expect(page.getByText('Aucune commande ici.')).toBeVisible();
  await page.goto('/admin/commandes/inconnue');
  await expect(page.getByText('Cette commande n’existe pas.')).toBeVisible();
});

test('effacer les informations d’une cliente : après la livraison seulement, avec une confirmation', async ({ page }) => {
  await ouvrir(page, '/admin/commandes/cmd-GNA-0050', (e) => {
    e.commandes = [commande({ statut: 'CONFIRMEE', confirmeeLe: new Date().toISOString() })];
    e.avis = [{ id: 'a1', nom: 'Fatou', message: 'Texte de test', commandeId: 'cmd-GNA-0050', accord: true, publie: true }];
  });
  const main = page.getByRole('main');
  const effacer = page.getByRole('button', { name: 'Effacer ses informations' });
  await expect(bouton(page, 'Livrée')).toBeVisible();
  await expect(effacer).toHaveCount(0);
  await bouton(page, 'Livrée').click();
  await effacer.click();
  const question = page.getByRole('dialog', { name: 'Effacer ses informations ?' });
  await expect(question).toContainText('Pour Fatou, commande GNA-0050, vous effacez le prénom, le téléphone et le quartier');
  await expect(question).toContainText('Son avis reste dans Témoignages');
  await capture(page, '05-effacer-question');
  await question.getByRole('button', { name: 'Garder' }).click();
  await expect(main).toContainText('Fatou, Mermoz');
  await effacer.click();
  await question.getByRole('button', { name: 'Effacer pour toujours' }).click();
  await toastDit(page, 'GNA-0050 : informations effacées');
  await expect(question).toHaveCount(0);
  await expect(main).toContainText('Cliente effacée, livraison');
  await expect(main).not.toContainText(/Fatou|Mermoz|\+221/);
  await expect(main).toContainText('Ensemble Sira rouge');
  await expect(main).toContainText('20 000 FCFA');
  await expect(main.getByRole('link', { name: /Écrire|avis/ })).toHaveCount(0);
  await expect(main.getByRole('button')).toHaveCount(0);
  await verifierEcran(page);
  await capture(page, '05-cliente-effacee');
  expect(await page.evaluate(() => JSON.stringify((JSON.parse(localStorage.getItem('gc-exemple')!) as { commandes: unknown }).commandes))).not.toMatch(/Fatou|Mermoz|771234567/);
  await page.goto('/admin/commandes');
  await expect(liste(page)).toHaveText([/Cliente effacée, livraison/]);
  await page.goto('/admin/ventes');
  await expect(main).toContainText('20 000 FCFA');
});
