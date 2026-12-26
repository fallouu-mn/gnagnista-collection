import type { VisiteuseDetail, VisiteuseResume } from '@gnagnista/shared';
import { ajouter, commanderWhatsApp, expect, jusquAuPaiement, test, unique } from './outils';

test('une visite complète venue de TikTok : les actions dans l’ordre, la provenance et la commande', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  const prenom = unique('Aminata');
  await page.goto('/?src=tiktok');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('navigation', { name: /^(Navigation|Pages)$/ }).getByRole('link', { name: 'Boutique' }).click();
  await page.getByRole('searchbox').fill(robe.nom);
  await expect(page.locator('main [data-carte]')).toHaveCount(1);
  // La recherche se note quand la frappe s'arrête.
  await page.waitForTimeout(1700);
  await page.locator('main [data-carte]').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(robe.nom);
  await page.getByRole('button', { name: 'Ajouter au panier' }).click();
  await jusquAuPaiement(page, prenom);
  await commanderWhatsApp(page);
  await page.waitForURL('https://wa.me/**');

  const [commande] = await vendeuse.commandes(prenom);
  const visite = async () => {
    const { visiteuses } = await vendeuse.api<{ visiteuses: VisiteuseResume[] }>('GET', '/visitors?provenance=TikTok');
    for (const { id } of visiteuses) {
      const v = await vendeuse.api<VisiteuseDetail>('GET', `/visitors/${id}`);
      if (v.evenements.some((e) => e.commande?.reference === commande!.reference)) return v;
    }
    return null;
  };
  await expect.poll(async () => (await visite())?.evenements.map((e) => e.action)).toEqual(['PAGE', 'PAGE', 'RECHERCHE', 'PRODUIT_VU', 'PANIER_AJOUT', 'WHATSAPP_OUVERT']);
  const v = (await visite())!;
  // Ni prénom, ni téléphone, ni quartier dans le journal des visites.
  expect(JSON.stringify(v)).not.toMatch(new RegExp(`${prenom}|77 ?123|Mermoz`));
  expect(v).toMatchObject({ provenance: 'TikTok', appareil: 'telephone', panierSansCommande: false });
  await vendeuse.page.goto(`/admin/visites/${v.id}`);
  const actions = vendeuse.page.getByRole('main').getByRole('listitem');
  await expect(actions.first()).toContainText('Arrive sur l’accueil');
  await expect(actions.nth(2)).toContainText(`Cherche «\u00a0${robe.nom}`);
  await vendeuse.page.getByRole('link', { name: `Voir la commande ${commande!.reference}` }).click();
  await expect(vendeuse.page.getByRole('heading', { level: 1, name: commande!.reference })).toBeVisible();
});

test('suivi refusé : plus rien n’est enregistré, et la commande marche toujours', async ({ page, vendeuse }) => {
  const robe = await vendeuse.article({ nom: unique('Robe'), prix: 15000 });
  const prenom = unique('Ndeye');
  await page.goto('/boutique?src=snapchat');
  await page.locator('footer').getByRole('button', { name: 'Refuser le suivi' }).click();
  await expect(page.locator('footer')).toContainText('Vos visites ne sont pas comptées.');
  const envois: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/api/events')) envois.push(r.url()); });
  await ajouter(page, robe);
  await jusquAuPaiement(page, prenom);
  await commanderWhatsApp(page);
  await page.waitForURL('https://wa.me/**');
  await page.waitForTimeout(500);
  expect(envois).toEqual([]);
  expect(await vendeuse.commandes(prenom)).toHaveLength(1);
  const { visiteuses } = await vendeuse.api<{ visiteuses: VisiteuseResume[] }>('GET', '/visitors?provenance=Snapchat');
  expect(visiteuses).toEqual([]);
});
