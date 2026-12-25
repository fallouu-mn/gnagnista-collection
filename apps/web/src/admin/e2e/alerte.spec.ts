import { ouvrir, test, titre, toastDit } from './outils';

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
    void boutique.creerCommande({ lignes: [{ varianteId: 'ex-rouge-m', quantite: 1 }], prenom: 'Fatou', telephone: '771234567', mode: 'RETRAIT', paiement: null, totalVu: 20000 });
  });
  await page.clock.runFor(31_000);
  await toastDit(page, 'Nouvelle commande GNA-0060');
});
