import type { Locator, Page } from '@playwright/test';
import { avecEtat, expect, ouvrirPanier, sansDebordement, surTelephone, test } from './outils';

const LIGNES = [{ slug: 'ensemble-sira-rouge', varianteId: 'ex-rouge-m', quantite: 2 }, { slug: 'robe-awa-leopard', varianteId: 'ex-awa-m', quantite: 1 }];

/** Le vrai WhatsApp et le vrai Wave ne sont jamais ouverts pendant un essai. */
test.beforeEach(async ({ context, page }) => {
  for (const site of ['https://wa.me/**', 'https://pay.wave.com/**']) await context.route(site, (r) => r.fulfill({ contentType: 'text/html', body: '<h1>App ouverte</h1>' }));
  await page.addInitScript((lignes) => {
    if (sessionStorage.getItem('essai') || !location.host.startsWith('localhost')) return;
    sessionStorage.setItem('essai', '1');
    localStorage.setItem('gc-panier', JSON.stringify({ version: 1, state: { lignes } }));
  }, LIGNES);
});

const tiroir = (page: Page) => page.getByRole('dialog');
async function jusquAuPaiement(page: Page) {
  await ouvrirPanier(page);
  await tiroir(page).getByRole('button', { name: 'Commander sur WhatsApp' }).click();
  await tiroir(page).getByLabel('Prénom').fill('Fatou');
  await tiroir(page).getByLabel('Téléphone').fill('77 123 45 67');
  await tiroir(page).getByLabel('Quartier, ou ville et pays').fill('Mermoz');
  await tiroir(page).getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByRole('dialog', { name: 'Paiement' })).toBeVisible();
}
/** Le fichier du logo est arrivé, entier. */
const logoCharge = (dans: Locator, fichier: string) => expect.poll(() => dans.locator(`img[src="/paiement/${fichier}.webp"]`).evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(288);
const messageOuvert = (page: Page) => new URL(page.url()).searchParams.get('text') ?? '';

test('chaque moyen de paiement a son logo, et son titre tient sur une ligne', async ({ page }) => {
  await page.goto('/boutique');
  await jusquAuPaiement(page);
  await logoCharge(tiroir(page).getByRole('button', { name: 'Payer avec Wave' }), 'pay-wave');
  await logoCharge(tiroir(page).getByRole('button', { name: 'Payer avec Orange Money' }), 'pay-om');
  for (const titre of ['Payer avec Wave', 'Payer avec Orange Money', 'Commander sur WhatsApp']) {
    const bouton = tiroir(page).getByRole('button', { name: titre });
    // Une seule ligne, et rien ne dépasse du bouton.
    expect(await bouton.locator('b').evaluate((b) => { const z = document.createRange(); z.selectNodeContents(b); return z.getClientRects().length; })).toBe(1);
    expect(await bouton.evaluate((b) => b.scrollWidth <= b.clientWidth)).toBe(true);
  }
});

test('commander sur WhatsApp : le message est exact, puis le panier se vide', async ({ page }) => {
  await page.goto('/boutique');
  await jusquAuPaiement(page);
  await sansDebordement(page);
  await tiroir(page).getByRole('button', { name: /Commander sur WhatsApp/ }).click();
  await page.waitForURL('https://wa.me/221783655983?**');
  const message = messageOuvert(page);
  expect(message).toContain('*Commande GNA-0042*');
  expect(message).toContain('1. Ensemble Sira rouge, taille M, rouge (promo)\n   2 x 20 000 = 40 000 FCFA');
  expect(message).toContain('*Total : 55 000 FCFA* (hors livraison)');
  expect(message).toContain('Prénom : Fatou\nTéléphone : +221 77 123 45 67\nLivraison à : Mermoz');
  await page.goBack();
  const retour = page.getByRole('dialog', { name: 'Avez-vous envoyé votre message ?' });
  await expect(retour).toContainText('GNA-0042');
  await expect(retour).toContainText('Total : 55 000 FCFA');
  await retour.getByRole('button', { name: 'Fermer' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('nombre')).toHaveCount(0);
  // Prénom, téléphone et quartier sont retenus pour la prochaine fois.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gc-infos')!).state)).toEqual({ prenom: 'Fatou', telephone: '77 123 45 67', quartier: 'Mermoz', mode: 'LIVRAISON' });
});

for (const { moyen, titre, aide } of [{ moyen: 'Wave', titre: 'Paiement par Wave', aide: 'votre app Wave' }, { moyen: 'Orange Money', titre: 'Paiement par Orange Money', aide: '#144#' }]) {
  test(`payer par ${moyen} : copier, recharger, puis envoyer la capture`, async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/boutique');
    await jusquAuPaiement(page);
    await tiroir(page).getByRole('button', { name: `Payer avec ${moyen}` }).click();
    const panneau = page.getByRole('dialog', { name: titre });
    await logoCharge(panneau, moyen === 'Wave' ? 'pay-wave' : 'pay-om');
    await expect(panneau).toContainText('55 000 FCFA');
    await expect(panneau).toContainText('78 365 59 83');
    await expect(panneau).toContainText('Gnagna Diouf');
    await expect(panneau).toContainText(aide);
    await panneau.getByRole('button', { name: 'Copier : numéro' }).click();
    await expect(panneau.getByRole('button', { name: 'Copié : numéro' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('783655983');
    await panneau.getByRole('button', { name: 'Copier : montant' }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('55000');
    await page.reload();
    await expect(panneau).toContainText('GNA-0042');
    await panneau.getByRole('button', { name: 'J’ai payé, envoyer ma capture' }).click();
    await page.waitForURL('https://wa.me/221783655983?**');
    expect(messageOuvert(page)).toContain(`*Payé par ${moyen}*, je vous envoie la capture juste après.`);
    await page.goBack();
    await expect(page.getByRole('dialog', { name: 'Avez-vous envoyé votre message ?' })).toContainText('GNA-0042 est réservée');
    // Le stock est réservé, le panier vidé.
    expect(await page.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('gc-exemple')!);
      return [e.commandes[0].statut, e.produits[0].variantes[1].stock, JSON.parse(localStorage.getItem('gc-panier')!).state.lignes.length];
    })).toEqual(['A_VERIFIER', 3, 0]);
  });
}

const commandes = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('gc-exemple')!).commandes as { reference: string; statut: string; envoiConfirme: boolean }[]).filter((c) => c.reference >= 'GNA-0042').map((c) => [c.reference, c.statut, c.envoiConfirme]));

test('au retour de WhatsApp : la question revient jusqu’à la réponse, et « Envoyer le message » garde la même commande, puis vient le merci', async ({ page }) => {
  await page.goto('/boutique');
  await jusquAuPaiement(page);
  await tiroir(page).getByRole('button', { name: /Commander sur WhatsApp/ }).click();
  await page.waitForURL('https://wa.me/**');
  const premier = messageOuvert(page);
  await page.goBack();
  const question = page.getByRole('dialog', { name: 'Avez-vous envoyé votre message ?' });
  for (const role of ['button', 'link'] as const) await expect(question.getByRole(role, { name: role === 'button' ? 'Oui, c’est envoyé' : 'Envoyer le message' })).toBeInViewport({ ratio: 1 });
  // L'action principale reste l'envoi, et rien ne remercie avant sa réponse.
  await expect(question.getByRole('link', { name: 'Envoyer le message' })).toHaveCSS('background-color', 'rgb(216, 17, 89)');
  await expect(page.getByText(/Merci/)).toHaveCount(0);
  await sansDebordement(page);
  await question.getByRole('link', { name: 'Envoyer le message' }).click();
  await page.waitForURL('https://wa.me/**');
  expect(messageOuvert(page)).toBe(premier);
  await page.goBack();
  // Fermer n'est pas répondre : la question revient à la prochaine visite.
  await question.getByRole('button', { name: 'Fermer' }).click();
  await page.goto('/');
  await expect(question).toBeVisible();
  expect(await commandes(page)).toEqual([['GNA-0042', 'NOUVELLE', false]]);
  await question.getByRole('button', { name: 'Oui, c’est envoyé' }).click();
  const merci = page.getByRole('dialog', { name: 'Merci Fatou !' });
  await expect(merci).toContainText('Commande GNA-0042');
  await expect(merci.getByRole('listitem')).toHaveText([/Gnagna vous répond/, /Elle prépare votre commande/, /Le livreur vous appelle/]);
  await expect(merci.getByRole('group', { name: 'Merci Fatou !' })).toBeFocused();
  // Le ruban et la couronne : une seule fois, en moins de 1,5 seconde.
  const fin = await merci.locator('.dessin').evaluate((d) => Math.max(...d.getAnimations({ subtree: true }).map((a) => Number(a.effect!.getComputedTiming().endTime))));
  expect(fin).toBeLessThan(1500);
  if (surTelephone(page)) await expect(merci.getByRole('button', { name: 'Continuer' })).toBeInViewport({ ratio: 1 });
  await sansDebordement(page);
  expect(await commandes(page)).toEqual([['GNA-0042', 'NOUVELLE', true]]);
  await merci.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('la commande a été confirmée ou annulée entre-temps : la question ne se pose plus', async ({ page }) => {
  await page.goto('/boutique');
  await jusquAuPaiement(page);
  await tiroir(page).getByRole('button', { name: /Commander sur WhatsApp/ }).click();
  await page.waitForURL('https://wa.me/**');
  await page.goBack();
  const decider = (statut: string) => page.evaluate((s) => { const e = JSON.parse(localStorage.getItem('gc-exemple')!); e.commandes[0].statut = s; localStorage.setItem('gc-exemple', JSON.stringify(e)); }, statut);
  await decider('ANNULEE');
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Commande annulée' })).toContainText('GNA-0042 a été annulée');
  await decider('CONFIRMEE');
  await page.reload();
  const fini = page.getByRole('dialog', { name: 'C’est confirmé' });
  await expect(fini).toContainText('Gnagna a confirmé votre commande GNA-0042');
  await fini.getByRole('status').getByRole('button', { name: 'Fermer' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('avec un lien marchand, Wave s’ouvre avec le montant exact et le panneau attend le retour', async ({ page }) => {
  await avecEtat(page, (e) => { e.reglages.lienWave = 'https://pay.wave.com/m/essai/c/sn/'; });
  await page.goto('/boutique');
  await jusquAuPaiement(page);
  await tiroir(page).getByRole('button', { name: 'Payer avec Wave' }).click();
  await page.waitForURL('https://pay.wave.com/m/essai/c/sn/?amount=55000');
  await page.goBack();
  const panneau = page.getByRole('dialog', { name: 'Paiement par Wave' });
  await expect(panneau.getByRole('link', { name: 'Rouvrir Wave' })).toHaveAttribute('href', 'https://pay.wave.com/m/essai/c/sn/?amount=55000');
  await expect(panneau.getByRole('button', { name: /Copier/ })).toHaveCount(0);
});

test('changer de moyen annule la première commande et garde le panier', async ({ page }) => {
  await page.goto('/boutique');
  await jusquAuPaiement(page);
  await tiroir(page).getByRole('button', { name: 'Payer avec Wave' }).click();
  await page.getByRole('button', { name: 'Changer de moyen de paiement' }).click();
  await page.getByRole('dialog', { name: 'Paiement', exact: true }).getByRole('button', { name: 'Payer avec Orange Money' }).click();
  await expect(page.getByRole('dialog', { name: 'Paiement par Orange Money' })).toContainText('GNA-0043');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gc-exemple')!).commandes.slice(0, 2).map((c: { statut: string }) => c.statut))).toEqual(['PAIEMENT_ATTENDU', 'ANNULEE']);
  // Panneau fermé : le panier permet d'y revenir.
  await page.getByRole('dialog', { name: 'Paiement par Orange Money' }).getByRole('button', { name: 'Fermer' }).click();
  await ouvrirPanier(page);
  await page.getByRole('button', { name: 'Reprendre' }).click();
  await expect(page.getByRole('dialog', { name: 'Paiement par Orange Money' })).toBeVisible();
});

test('un champ oublié est signalé sous le champ, et rien ne part', async ({ page }) => {
  await page.goto('/boutique');
  await ouvrirPanier(page);
  await tiroir(page).getByRole('button', { name: 'Commander sur WhatsApp' }).click();
  await tiroir(page).getByRole('button', { name: 'Continuer' }).click();
  await expect(tiroir(page).getByLabel('Prénom')).toHaveAccessibleDescription('Écrivez votre prénom.');
  await expect(tiroir(page).getByLabel('Prénom')).toBeFocused();
  await expect(tiroir(page).getByLabel('Téléphone')).toHaveAccessibleDescription(/Écrivez votre numéro de téléphone\.$/);
  await expect(tiroir(page).getByLabel('Quartier, ou ville et pays')).toHaveAccessibleDescription('Écrivez votre quartier, ou votre ville.');
  // Retrait sur place : le quartier n'est plus demandé, et le message le dit.
  await tiroir(page).getByRole('button', { name: /Venir sur place/ }).click();
  await expect(tiroir(page).getByLabel('Quartier, ou ville et pays')).toHaveCount(0);
  await tiroir(page).getByLabel('Prénom').fill('Awa');
  await tiroir(page).getByLabel('Téléphone').fill('+33 6 12 34 56 78');
  await tiroir(page).getByRole('button', { name: 'Continuer' }).click();
  await expect(tiroir(page)).toContainText('Retrait sur place, à Thiaroye.');
  await tiroir(page).getByRole('button', { name: /Commander sur WhatsApp/ }).click();
  await page.waitForURL('https://wa.me/**');
  expect(messageOuvert(page)).toContain('Prénom : Awa\nTéléphone : +33 6 12 34 56 78\nRetrait sur place, à Thiaroye');
  await page.goBack();
  await page.getByRole('button', { name: 'Oui, c’est envoyé' }).click();
  const merci = page.getByRole('dialog', { name: 'Merci Awa !' });
  await expect(merci.getByRole('listitem').last()).toHaveText(/Vous venez la chercher.*Sur place, à Thiaroye\./);
  await expect(merci).not.toContainText('livreur');
});

test('le téléphone : clavier de chiffres, +221 par défaut, autres pays acceptés', async ({ page }) => {
  await page.goto('/boutique');
  await ouvrirPanier(page);
  await tiroir(page).getByRole('button', { name: 'Commander sur WhatsApp' }).click();
  const champ = tiroir(page).getByLabel('Téléphone');
  await expect(champ).toHaveAttribute('inputmode', 'tel');
  await tiroir(page).getByLabel('Prénom').fill('Fatou');
  await tiroir(page).getByLabel('Quartier, ou ville et pays').fill('Mermoz');
  const indicatif = tiroir(page).getByText('+221', { exact: true });
  await expect(indicatif).toBeVisible();
  const continuer = tiroir(page).getByRole('button', { name: 'Continuer' });
  for (const [saisie, message] of [['77 123', 'Écrivez les 9 chiffres'], ['06 12 34 56 78', 'Hors du Sénégal, commencez par +'], ['+33 6 12', 'ne semble pas complet']] as const) {
    await champ.fill(saisie);
    await continuer.click();
    await expect(tiroir(page).getByRole('alert').filter({ hasText: message })).toBeVisible();
    await expect(champ).toBeFocused();
  }
  // Avec son propre indicatif, « +221 » s'efface.
  await expect(indicatif).toHaveCount(0);
  await champ.fill('+33 6 12 34 56 78');
  await sansDebordement(page);
  await continuer.click();
  await expect(page.getByRole('dialog', { name: 'Paiement' })).toBeVisible();
});

test('une promo finit pendant la commande : le panier corrigé demande une nouvelle validation', async ({ page }) => {
  await page.clock.install();
  await avecEtat(page, (e) => { e.produits[0]!.promoFin = new Date(Date.now() + 60_000).toISOString(); });
  await page.goto('/boutique');
  await jusquAuPaiement(page);
  await expect(tiroir(page)).toContainText('55 000 FCFA');
  await page.clock.fastForward(120_000);
  await tiroir(page).getByRole('button', { name: /Commander sur WhatsApp/ }).click();
  const panier = page.getByRole('dialog', { name: 'Votre panier' });
  await expect(panier.getByRole('alert')).toContainText('Votre panier a changé');
  await expect(panier).toContainText('Nouveau prix : 25 000 FCFA, au lieu de 20 000 FCFA');
  await expect(panier.getByTestId('total')).toHaveText('65 000 FCFA');
  // Aucune commande n'a été créée. La deuxième validation passe.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gc-exemple')!).commandes.length)).toBe(0);
  await panier.getByRole('button', { name: 'Commander sur WhatsApp' }).click();
  await tiroir(page).getByRole('button', { name: 'Continuer' }).click();
  await tiroir(page).getByRole('button', { name: /Commander sur WhatsApp/ }).click();
  await page.waitForURL('https://wa.me/**');
  expect(messageOuvert(page)).toContain('*Total : 65 000 FCFA*');
});

test('tout le parcours se fait au clavier seul', async ({ page }) => {
  await page.goto('/produit/robe-awa-leopard');
  const touche = async (nom: string | RegExp) => {
    // On avance avec Tab jusqu'au bouton voulu, comme une personne sans souris.
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      const trouve = await page.evaluate(() => { const e = document.activeElement as HTMLElement; return e.getAttribute('aria-label') ?? e.innerText ?? ''; });
      if (typeof nom === 'string' ? trouve.trim() === nom : nom.test(trouve)) { await page.keyboard.press('Enter'); return; }
    }
    throw new Error(`« ${String(nom)} » n’est pas atteint au clavier`);
  };
  await expect(page.getByRole('button', { name: 'Choisissez une taille' })).toBeVisible();
  await touche('L');
  await touche('Ajouter au panier');
  await expect(page.getByRole('status', { name: 'Messages' })).toContainText('est dans votre panier');
  await touche(/^(Voir le panier|Panier, 4 articles|Ouvrir le panier, 4 articles)$/);
  await touche('Commander sur WhatsApp');
  await expect(page.getByLabel('Prénom')).toBeFocused();
  await page.keyboard.type('Fatou');
  await page.keyboard.press('Tab');
  await page.keyboard.type('771234567');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Mermoz');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Paiement', exact: true })).toBeVisible();
  await touche(/^Commander sur WhatsApp/);
  await page.waitForURL('https://wa.me/**');
  expect(messageOuvert(page)).toContain('Robe Awa léopard, taille L');
  await page.goBack();
  await expect(page.getByRole('dialog', { name: 'Avez-vous envoyé votre message ?' })).toBeVisible();
  await touche('Oui, c’est envoyé');
  await expect(page.getByRole('dialog', { name: 'Merci Fatou !' })).toBeVisible();
  await touche('Continuer');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('avec les animations réduites, la commande va jusqu’au bout', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/boutique');
  await jusquAuPaiement(page);
  await tiroir(page).getByRole('button', { name: 'Payer avec Wave' }).click();
  await page.getByRole('button', { name: 'J’ai payé, envoyer ma capture' }).click();
  await page.waitForURL('https://wa.me/**');
  await page.goBack();
  await page.getByRole('button', { name: 'Oui, c’est envoyé' }).click();
  const merci = page.getByRole('dialog', { name: 'Merci Fatou !' });
  await expect(merci).toContainText('après avoir vérifié votre paiement');
  // Rien ne bouge, et tout est à sa place : ruban noué, couronne posée, texte lisible.
  expect(await merci.locator('.dessin, .suit').evaluateAll((e) => e.flatMap((x) => x.getAnimations({ subtree: true })).length)).toBe(0);
  await expect(merci.locator('.suit')).toHaveCSS('opacity', '1');
});
