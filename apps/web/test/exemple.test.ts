import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NouvelleCommande } from '@gnagnista/shared';
import { adminExemple as admin } from '../src/donnees/exemple/admin';
import { boutiqueExemple as boutique } from '../src/donnees/exemple/boutique';
import { remettreAZero } from '../src/donnees/exemple/magasin';

vi.stubGlobal('location', { origin: 'https://exemple.test' });
beforeEach(async () => {
  remettreAZero();
  await admin.connexion({ email: 'vendeuse@exemple.test', motDePasse: 'exemple' });
});

const stock = async (slug: string, taille: string) => (await boutique.produit(slug)).variantes.find((v) => v.taille === taille)!.stock;
const commande = (plus: Partial<NouvelleCommande> = {}) => ({
  lignes: [{ varianteId: 'ex-rouge-m', quantite: 2 }], prenom: 'Fatou', telephone: '771234567', mode: 'LIVRAISON', quartier: 'Mermoz', paiement: null, totalVu: 40000, ...plus,
}) as NouvelleCommande;

describe('catalogue d’exemple', () => {
  it('montre les promos d’abord, puis les nouveautés', async () => {
    const { produits, total } = await boutique.produits();
    expect(total).toBe(5);
    expect(produits.map((p) => p.id)).toEqual(['ex-rouge', 'ex-jaune', 'ex-awa', 'ex-marine', 'ex-marron']);
  });
  it('cherche sans accent et filtre', async () => {
    const ids = async (f: Parameters<typeof boutique.produits>[0]) => (await boutique.produits(f)).produits.map((p) => p.id);
    expect(await ids({ q: 'LEOPARD' })).toEqual(['ex-awa']);
    expect(await ids({ promo: true, tri: 'prix' })).toEqual(['ex-jaune', 'ex-rouge']);
    expect(await ids({ taille: 'XL' })).toEqual(['ex-marine']);
    expect(await ids({ prixMax: 15000 })).toEqual(['ex-awa']);
  });
  it('annonce la catégorie vide et ne publie aucun avis', async () => {
    expect((await boutique.categories()).map((c) => [c.nom, c.nombre])).toEqual([['Ensembles', 4], ['Robes', 1], ['Jupes', 0]]);
    expect(await boutique.avis()).toEqual([]);
  });
});

describe('commande d’exemple', () => {
  it('recalcule le total et refuse un panier périmé, sans créer de commande', async () => {
    const c = await boutique.creerCommande(commande());
    expect(c).toMatchObject({ reference: 'GNA-0042', total: 40000, paiement: null });
    expect(decodeURIComponent(c.whatsappUrl!)).toContain('2 x 20 000 = 40 000 FCFA');
    await expect(boutique.creerCommande(commande({ totalVu: 1 }))).rejects.toMatchObject({ code: 'PANIER_CHANGE', panier: { total: 40000 } });
    await expect(boutique.creerCommande(commande({ lignes: [{ varianteId: 'ex-rouge-m', quantite: 9 }] }))).rejects.toMatchObject({ code: 'STOCK_INSUFFISANT', panier: { lignes: [{ stock: 5, quantite: 5 }] } });
    expect((await admin.commandes({ q: 'fatou' })).length).toBe(1);
  });
  it('réserve à la capture, une seule fois, et rend le stock exact', async () => {
    const c = await boutique.creerCommande(commande({ paiement: 'WAVE' }));
    expect(c.paiement).toEqual({ mode: 'manuel', moyen: 'WAVE', montant: 40000, beneficiaire: 'Gnagna Diouf', numero: '78 365 59 83' });
    expect(await stock('ensemble-sira-rouge', 'M')).toBe(5);
    const a = await boutique.capture(c.reference, c.jeton);
    expect(await boutique.capture(c.reference, c.jeton)).toEqual(a);
    expect(await stock('ensemble-sira-rouge', 'M')).toBe(3);
    const [gardee] = await admin.commandes({ statut: 'A_VERIFIER' });
    expect(gardee).not.toHaveProperty('jeton');
    await admin.changerStatut(gardee!.id, 'ANNULEE');
    expect(await stock('ensemble-sira-rouge', 'M')).toBe(5);
  });
  it('cache une commande si le jeton est faux', async () => {
    const c = await boutique.creerCommande(commande({ paiement: 'WAVE' }));
    await expect(boutique.commande(c.reference, 'faux')).rejects.toMatchObject({ statut: 404 });
  });
});

describe('admin d’exemple', () => {
  it('exige la connexion', async () => {
    await admin.deconnexion();
    await expect(admin.produits()).rejects.toMatchObject({ statut: 401 });
    await expect(admin.connexion({ email: 'a@exemple.test', motDePasse: 'faux' })).rejects.toMatchObject({ statut: 401 });
  });
  it('montre tout de suite dans la boutique ce que fait la vendeuse', async () => {
    const jupe = await admin.creerProduit({
      nom: 'Jupe Test', categorieId: 'cat-jupes', prix: 10000, statut: 'EN_LIGNE',
      medias: [{ type: 'PHOTO', cloudinaryId: '/photos/p1.jpg', alt: '' }], variantes: [{ taille: '38', couleur: '', codeCouleur: null, stock: 1 }],
    });
    expect((await boutique.produit('jupe-test')).id).toBe(jupe.id);
    await admin.supprimerProduit(jupe.id);
    await expect(boutique.produit('jupe-test')).rejects.toMatchObject({ statut: 404 });
    await expect(admin.creerProduit({ nom: 'Sans photo', categorieId: 'cat-jupes', prix: 10000, statut: 'EN_LIGNE' })).rejects.toMatchObject({ champs: { medias: 'Ajoutez au moins une photo.' } });
  });
  it('ajoute ou retire des pièces depuis la fiche, sans effacer une vente faite entre-temps', async () => {
    const { variantes } = await admin.produit('ex-rouge');
    const fiche = (changementM: number) => variantes.map(({ stock: _stock, ...v }) => ({ ...v, changement: v.taille === 'M' ? changementM : 0 }));
    await admin.changerStock('ex-rouge-m', -1);
    await admin.modifierProduit('ex-rouge', { variantes: fiche(2) });
    expect(await stock('ensemble-sira-rouge', 'M')).toBe(6);
    await expect(admin.modifierProduit('ex-rouge', { variantes: fiche(-7) })).rejects.toMatchObject({ code: 'STOCK_INSUFFISANT', statut: 409 });
    expect(await stock('ensemble-sira-rouge', 'M')).toBe(6);
  });
  it('déplace les articles d’une catégorie supprimée', async () => {
    await expect(admin.supprimerCategorie('cat-robes')).rejects.toMatchObject({ code: 'CATEGORIE_PLEINE', nombre: 1 });
    await admin.supprimerCategorie('cat-robes', 'cat-ensembles');
    expect((await admin.categories()).map((c) => c.nombre)).toEqual([5, 0]);
  });
  it('ne publie pas un avis sans texte et protège les réglages de paiement', async () => {
    await expect(admin.modifierAvis('avis-1', { accord: true, publie: true })).rejects.toMatchObject({ statut: 400 });
    expect((await admin.avis()).some((a) => a.publie)).toBe(false);
    await expect(admin.modifierReglages({ beneficiaire: 'Autre' })).rejects.toMatchObject({ champs: { motDePasse: 'Mot de passe incorrect.' } });
  });
});
