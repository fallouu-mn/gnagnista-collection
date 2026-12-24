import type { Page } from '@playwright/test';
import { annuler, capture, commande, expect, ouvrir, test, titre, toastDit, verifierEcran } from './outils';

const ligne = (page: Page, nom: string) => page.getByRole('main').getByRole('link', { name: new RegExp(nom) });
const bouton = (page: Page, name: string) => page.getByRole('main').getByRole('button', { name, exact: true });

test('demander, recopier, publier avec accord, masquer, supprimer', async ({ page }) => {
  await ouvrir(page, '/admin/temoignages', (e) => {
    e.avis = ['Fatou Ndoye', 'Madeleine'].map((nom, i) => ({ id: `avis-${i + 1}`, nom, message: '', commandeId: null, accord: false, publie: false }));
  });
  await titre(page, 'Témoignages');
  await expect(ligne(page, 'Fatou Ndoye')).toContainText('À remplir');
  await verifierEcran(page);
  await capture(page, '08-temoignages');
  await ligne(page, 'Fatou Ndoye').click();
  await titre(page, 'Avis');
  const lien = await page.getByRole('link', { name: 'Demander son avis sur WhatsApp' }).getAttribute('href');
  expect(lien).toMatch(/^https:\/\/wa\.me\/\?text=/);
  expect(new URL(lien!).searchParams.get('text')).toContain('Bonjour Fatou !');

  await bouton(page, 'Publier').click();
  await expect(page.getByText('Recopiez son message avant de publier.')).toBeVisible();
  await expect(page.getByText('Il faut l’accord de la cliente pour afficher son avis.')).toBeVisible();
  await page.getByLabel('Son message').fill('La robe tombe très bien.');
  await page.getByRole('button', { name: '1. Très satisfaite' }).click();
  await expect(page.getByLabel('Son message')).toHaveValue('Très satisfaite. La robe tombe très bien.');
  await bouton(page, 'Publier').click();
  await expect(page.getByText('Il faut l’accord de la cliente pour afficher son avis.')).toBeVisible();
  await expect(page.getByText('Il faut l’accord de la cliente pour afficher son avis.')).toBeInViewport({ ratio: 1 });
  await verifierEcran(page);
  await capture(page, '08-avis');
  await page.getByLabel('La cliente est d’accord pour l’afficher').check();
  await bouton(page, 'Publier').click();
  await toastDit(page, 'Avis publié : Fatou Ndoye');
  await expect(ligne(page, 'Fatou Ndoye')).toContainText('Affiché');

  await ligne(page, 'Fatou Ndoye').click();
  await bouton(page, 'Masquer').click();
  await toastDit(page, 'Avis masqué');
  await expect(ligne(page, 'Fatou Ndoye')).toContainText('Masqué');
  await annuler(page);
  await expect(ligne(page, 'Fatou Ndoye')).toContainText('Affiché');

  await ligne(page, 'Fatou Ndoye').click();
  await page.getByRole('button', { name: 'Supprimer cet avis' }).click();
  await toastDit(page, 'Avis supprimé');
  await expect(ligne(page, 'Fatou Ndoye')).toHaveCount(0);
  await annuler(page);
  await expect(ligne(page, 'Fatou Ndoye')).toContainText('Affiché');
});

test('depuis une commande livrée', async ({ page }) => {
  await ouvrir(page, '/admin/commandes/cmd-GNA-0050', (e) => { e.commandes = [commande({ prenom: 'Aminata', statut: 'LIVREE' })]; });
  await page.getByRole('link', { name: 'Ajouter son avis' }).click();
  await expect(page.getByLabel('Son nom')).toHaveValue('Aminata');
  await bouton(page, 'Enregistrer').click();
  await toastDit(page, 'Avis enregistré : Aminata');
  // De retour sur la commande, le bouton mène à l'avis déjà créé.
  await page.getByRole('link', { name: 'Voir son avis' }).click();
  await expect(page.getByLabel('Son nom')).toHaveValue('Aminata');
});

test('un avis de 300 caractères avec des emojis se saisit en entier', async ({ page }) => {
  const texte = `${'Texte d’essai 😍 assez long 👗✨. '.repeat(12).slice(0, 292)} fin 💃🏾`;
  expect(texte.length).toBeGreaterThanOrEqual(298);
  await ouvrir(page, '/admin/temoignages/nouveau');
  await page.getByLabel('Son nom').fill('Cliente d’essai');
  await page.getByLabel('Son message').fill(texte);
  await expect(page.getByLabel('Son message')).toHaveValue(texte);
  await capture(page, '08-avis-long');
  await page.getByLabel('La cliente est d’accord pour l’afficher').check();
  await bouton(page, 'Publier').click();
  await toastDit(page, 'Avis publié : Cliente d’essai');
  await verifierEcran(page);
  await ligne(page, 'Cliente d’essai').click();
  await expect(page.getByLabel('Son message')).toHaveValue(texte);
});

test('aucun avis', async ({ page }) => {
  await ouvrir(page, '/admin/temoignages');
  await expect(page.getByText('Aucun avis pour le moment.')).toBeVisible();
  await page.goto('/admin/temoignages/inconnu');
  await expect(page.getByText('Cet avis n’existe plus.')).toBeVisible();
});
