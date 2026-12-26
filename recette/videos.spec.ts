import type { VideoAdmin } from '@gnagnista/shared';
import { commanderWhatsApp, expect, jusquAuPaiement, messageOuvert, test, toast, unique } from './outils';

const FICHIER = 'apps/web/public/videos/v1.mp4';
/** La page ouverte demande le changement toutes les 15 secondes. */
const DIRECT = { timeout: 20_000 };
const ESPACES = /\s/g;

test('une vidéo : envoyée du téléphone, vue sur l’accueil, commandée au prix de l’article, puis supprimée', async ({ page, vendeuse, baseURL }) => {
  test.setTimeout(150_000);
  const { page: v } = vendeuse;
  const robe = await vendeuse.article({ nom: unique('Robe filmée'), prix: 20_000, prixPromo: 16_000 });
  const titre = unique('Portée');
  const vignette = page.getByRole('list', { name: 'Nouveautés en vidéo' }).getByRole('link', { name: new RegExp(titre) });
  const lecteur = page.getByRole('dialog', { name: 'Nouveautés en vidéo' });
  const enregistree = async () => (await vendeuse.api<{ videos: VideoAdmin[] }>('GET', '/videos')).videos.find((x) => x.titre === titre)!;

  // La cliente a déjà l'accueil sous les yeux.
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Vient d’arriver' })).toBeAttached();
  await expect(vignette).toHaveCount(0);

  await v.goto('/admin/videos/nouvelle');
  await v.getByLabel('Choisir une vidéo').setInputFiles(FICHIER);
  await v.getByLabel('Titre (facultatif)').fill(titre);
  await v.getByRole('checkbox', { name: new RegExp(robe.nom) }).check();
  await expect(v.getByText('Vidéo envoyée.')).toBeVisible();
  await vendeuse.bouton('Publier').click();
  await vendeuse.toast('Vidéo publiée');

  await expect(vignette).toBeAttached(DIRECT);
  await expect(vignette).toContainText('−20 %');
  await vignette.click();
  await expect.poll(() => lecteur.locator('video').evaluate((e: HTMLVideoElement) => e.currentTime), DIRECT).toBeGreaterThan(0);
  await expect.poll(async () => (await enregistree()).vues).toBe(1);
  await expect(lecteur).toContainText('Jusqu’au');

  // La promo s'arrête pendant qu'elle regarde.
  await vendeuse.api('PATCH', `/products/${robe.id}`, { prixPromo: null, promoFin: null });
  await expect(lecteur).not.toContainText('−20 %', DIRECT);
  await expect.poll(async () => (await lecteur.innerText()).replace(ESPACES, '')).toContain('20000FCFA');
  expect((await lecteur.innerText()).replace(ESPACES, '')).not.toContain('16000');

  await lecteur.getByRole('button', { name: `Commander ${robe.nom}` }).click();
  await page.getByRole('dialog', { name: robe.nom }).getByRole('button', { name: 'Ajouter au panier' }).click();
  await expect(toast(page)).toContainText(robe.nom);
  await expect(lecteur).toBeVisible();
  await page.goBack();
  await expect(lecteur).toHaveCount(0);
  const prenom = unique('Awa');
  await jusquAuPaiement(page, prenom);
  await commanderWhatsApp(page);
  await expect(page).toHaveURL(/wa\.me/);
  expect(messageOuvert(page).replace(ESPACES, '')).toContain('20000FCFA');
  expect(await vendeuse.commandes(prenom)).toHaveLength(1);

  // Le lien envoyé à WhatsApp montre la bonne image et le bon titre.
  const { id } = await enregistree();
  const apercu = await (await page.request.get(`${baseURL}/video/${id}`, { headers: { 'User-Agent': 'WhatsApp/2.23' } })).text();
  expect(apercu).toContain(titre);
  expect(apercu).toMatch(/property="og:image" content="https:\/\/res\.cloudinary\.com\//);

  await v.goto(`/admin/videos/${id}`);
  await vendeuse.bouton('Supprimer cette vidéo').click();
  await vendeuse.toast('Vidéo supprimée');
  await page.goto(`/video/${id}`);
  await expect(lecteur.getByText('Cette vidéo n’est plus en ligne.')).toBeVisible();
});
