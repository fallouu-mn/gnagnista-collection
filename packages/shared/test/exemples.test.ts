import { describe, expect, it } from 'vitest';
import { avisPubliable, ModifProduitSchema, ModifReglagesSchema, NouveauProduitSchema, NouvelAvisSchema } from '../src';
import { APROPOS, CATEGORIES_EXEMPLE, produitsExemple, REGLAGES_EXEMPLE, versCarte, versDetail } from '../src/exemples';

const maintenant = new Date('2026-12-23T12:00:00Z');
const produits = produitsExemple(maintenant);
const detail = (slug: string) => versDetail(produits.find((p) => p.slug === slug)!, produits, CATEGORIES_EXEMPLE, 2, maintenant);

describe('données d’exemple', () => {
  it('suit le contrat, avec les 5 produits de la maquette', () => {
    expect(produits).toHaveLength(5);
    expect(versCarte(produits[0]!, CATEGORIES_EXEMPLE, 2, maintenant)).toEqual({
      id: 'ex-rouge', nom: 'Ensemble Sira rouge', slug: 'ensemble-sira-rouge', categorie: { nom: 'Ensembles', slug: 'ensembles' },
      prix: 25000, prixActif: 20000, pourcentage: 20, promoFin: '2026-12-31T23:59:59.999Z',
      photos: [{ url: '/photos/rouge1.jpg', alt: 'Ensemble Sira rouge' }, { url: '/photos/rouge2.jpg', alt: 'Ensemble Sira rouge, autre vue' }],
      stockTotal: 10, seuil: 2,
    });
  });
  it('donne une fiche complète, sans se proposer elle-même', () => {
    const d = detail('robe-awa-leopard');
    expect(d.variantes.map((v) => [v.taille, v.stock])).toEqual([['S', 1], ['M', 2], ['L', 4]]);
    expect(d.tenue.map((p) => p.id)).toEqual(['ex-rouge', 'ex-marine']);
    expect(d.proches).toHaveLength(4);
    expect(d.proches.some((p) => p.id === d.id)).toBe(false);
  });
  it('revient au prix normal quand la promo est finie', () => {
    expect(versCarte(produits[0]!, CATEGORIES_EXEMPLE, 2, new Date('2027-01-01T00:00:00Z'))).toMatchObject({ prixActif: 25000, pourcentage: 0, promoFin: null });
  });
  it('laisse vide ce que Gnagna n’a pas encore confirmé', () => {
    expect(APROPOS.echanges).toBe('');
    expect([APROPOS.zones, APROPOS.delai, APROPOS.fraisLivraison]).toEqual(['Partout dans le monde', 'En moins de 24 h au Sénégal', 'Fixé par le livreur, selon l’endroit']);
    expect(REGLAGES_EXEMPLE.lienWave).toBeNull();
  });
});

describe('écritures de l’admin', () => {
  it('ne publie pas un avis sans texte ou sans accord', () => {
    expect(avisPubliable({ message: '  ', accord: true })).toBe(false);
    expect(avisPubliable({ message: 'Très contente', accord: false })).toBe(false);
    expect(NouvelAvisSchema.safeParse({ nom: 'Test', message: '', accord: true, publie: true }).success).toBe(false);
    expect(NouvelAvisSchema.safeParse({ nom: 'Test', message: 'Très contente', accord: true, publie: true }).success).toBe(true);
  });
  it('change le stock d’une taille existante par un écart, jamais par un total', () => {
    const t = { taille: 'M', couleur: '', codeCouleur: null };
    const lire = (v: object) => ModifProduitSchema.safeParse({ variantes: [v] });
    expect(lire({ ...t, id: 'v1', changement: -1 }).data).toEqual({ variantes: [{ ...t, id: 'v1', changement: -1 }] });
    expect(lire({ ...t, stock: 3 }).data).toEqual({ variantes: [{ ...t, stock: 3 }] });
    for (const refus of [{ ...t, id: 'v1', stock: 3 }, { ...t, id: 'v1', stock: 3, changement: 1 }, { ...t, id: 'v1' }, { ...t, changement: 1 }, { ...t, stock: -1 }, { ...t, id: 'v1', changement: 0.5 }]) {
      expect(lire(refus).success).toBe(false);
    }
    expect(lire({ ...t, taille: ' ', id: 'v1', changement: 0 }).error!.issues[0]).toMatchObject({ path: ['variantes', 0, 'taille'], message: 'Écrivez la taille.' });
    expect(NouveauProduitSchema.safeParse({ nom: 'Robe', categorieId: 'c', prix: 1, variantes: [{ ...t, id: 'v1', changement: 1 }] }).success).toBe(false);
  });
  it('refuse une promo plus chère que le prix', () => {
    expect(NouveauProduitSchema.safeParse({ nom: 'Robe', categorieId: 'c', prix: 10000, prixPromo: 12000 }).success).toBe(false);
  });
  it('redemande le mot de passe pour un réglage de paiement', () => {
    const lienWave = 'https://pay.wave.com/m/M_test/c/sn/';
    expect(ModifReglagesSchema.safeParse({ lienWave }).success).toBe(false);
    expect(ModifReglagesSchema.safeParse({ lienWave, motDePasse: 'x' }).success).toBe(true);
    expect(ModifReglagesSchema.safeParse({ lienWave: 'https://pay.wave.com.pirate.sn/m/x', motDePasse: 'x' }).success).toBe(false);
    expect(ModifReglagesSchema.safeParse({ seuilStock: 3 }).success).toBe(true);
  });
});
