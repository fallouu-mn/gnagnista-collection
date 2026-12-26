import { ModifProduitSchema, NouveauProduitSchema } from '@gnagnista/shared';
import { produitsExemple } from '@gnagnista/shared/exemples';
import { describe, expect, it } from 'vitest';
import { avecStock, basculerTaille, creationArrivee, depuisProduit, erreursDe, type Fiche, ficheVide, gardees, modifArrivee, nouvelleCouleur, stockAffiche, stocksDe, versModif, versNouveau } from '../fiche/modele';
import { dimensions } from '../medias/reduire';

const rouge = produitsExemple().find((p) => p.id === 'ex-rouge')!;
const taille = (f: Fiche, t: string) => f.couleurs[0]!.tailles.find((x) => x.taille === t)!;
const changerTaille = (f: Fiche, t: string, voulu: number, stocks = stocksDe(rouge)): Fiche => ({ ...f, couleurs: f.couleurs.map((c) => ({ ...c, tailles: c.tailles.map((x) => (x.taille === t ? avecStock(x, voulu, stocks) : x)) })) });

const pleine: Fiche = {
  ...ficheVide('cat-robes'), nom: ' Robe Test ', prix: '15000', photos: [{ cle: 'a', cloudinaryId: 'gnagnista/a', url: '' }, { cle: 'b', cloudinaryId: 'gnagnista/b', url: '' }], couleurs: [nouvelleCouleur(['S', 'M'])],
};

describe('nouvel article', () => {
  it('suit le contrat, avec le stock de départ et sans identifiant', () => {
    const n = versNouveau(pleine);
    expect(NouveauProduitSchema.safeParse(n).success).toBe(true);
    expect(n).toMatchObject({ nom: 'Robe Test', prix: 15000, prixPromo: null, statut: 'EN_LIGNE', medias: [{ alt: 'Robe Test' }, { alt: 'Robe Test, photo 2' }] });
    expect(n.variantes).toEqual([{ taille: 'S', couleur: '', codeCouleur: null, stock: 1 }, { taille: 'M', couleur: '', codeCouleur: null, stock: 1 }]);
  });
  it('reconnaît un article déjà créé quand la réponse s’est perdue', () => {
    const cree = { ...rouge, nom: 'Robe Test', medias: [{ ...rouge.medias[0]!, cloudinaryId: 'gnagnista/a' }] };
    expect(creationArrivee(versNouveau(pleine), [rouge, cree])).toBe(cree);
    expect(creationArrivee(versNouveau(pleine), [rouge])).toBeUndefined();
  });
});

describe('stock d’une taille existante', () => {
  it('part comme un changement, jamais comme un total', () => {
    const m = versModif(changerTaille(depuisProduit(rouge), 'M', 8), rouge);
    expect(Object.keys(m)).toEqual(['variantes']);
    expect(m.variantes!.map((v) => [v.taille, v.id ? v.changement : null])).toEqual([['S', 0], ['M', 3], ['L', 0], ['XL', 0]]);
    expect(m.variantes!.every((v) => v.id && !('stock' in v))).toBe(true);
    expect(ModifProduitSchema.safeParse(m).success).toBe(true);
  });
  it('garde l’écart quand une vente passe pendant la saisie', () => {
    const f = changerTaille(depuisProduit(rouge), 'M', 7);
    const apresVente = new Map([...stocksDe(rouge), ['ex-rouge-m', 4]]);
    expect(stockAffiche(taille(f, 'M'), apresVente)).toBe(6);
    expect(versModif(f, rouge, apresVente).variantes!.find((v) => v.taille === 'M')).toMatchObject({ changement: 2 });
  });
  it('ne retire jamais plus de pièces qu’il n’en reste', () => {
    const f = changerTaille(depuisProduit(rouge), 'M', 0);
    expect(versModif(f, rouge, new Map([...stocksDe(rouge), ['ex-rouge-m', 2]])).variantes!.find((v) => v.taille === 'M')).toMatchObject({ changement: -2 });
  });
  it('mélange tailles existantes et nouvelle taille', () => {
    const f = depuisProduit(rouge);
    const m = versModif({ ...f, couleurs: [basculerTaille(f.couleurs[0]!, 'XXL')] }, rouge);
    expect(m.variantes!.at(-1)).toEqual({ taille: 'XXL', couleur: 'rouge', codeCouleur: '#E5303A', stock: 1 });
  });
  it('une taille retirée puis remise garde son identifiant et son écart', () => {
    const c = depuisProduit(rouge).couleurs[0]!;
    const sans = basculerTaille(c, 'M');
    expect(gardees(sans).map((t) => t.taille)).toEqual(['S', 'L', 'XL']);
    expect(gardees(basculerTaille(sans, ' m ')).find((t) => t.taille === 'M')!.id).toBe('ex-rouge-m');
  });
});

describe('modification', () => {
  it('n’envoie rien si rien n’a changé, et seulement ce qui a changé sinon', () => {
    const f = depuisProduit(rouge);
    expect(versModif(f, rouge)).toEqual({});
    expect(versModif({ ...f, prix: '27000' }, rouge)).toEqual({ prix: 27000 });
    expect(versModif({ ...f, prixPromo: '' }, rouge)).toEqual({ prixPromo: null, promoFin: null });
    expect(versModif({ ...f, photos: [...f.photos].reverse() }, rouge).medias!.map((m) => m.cloudinaryId)).toEqual(['/photos/rouge2.jpg', '/photos/rouge1.jpg']);
  });
  it('oublie une promo finie, et garde le brouillon qui parle d’elle', () => {
    const apres = new Date(Date.parse(rouge.promoFin!) + 1);
    expect(depuisProduit(rouge, apres)).toMatchObject({ prix: '25000', prixPromo: '', promoFin: '' });
    expect(depuisProduit(rouge, new Date(rouge.promoFin!))).toMatchObject({ prixPromo: '20000', promoFin: rouge.promoFin!.slice(0, 10) });
  });
  it('une date de promo sans réponse n’est pas crue arrivée', () => {
    const m = versModif({ ...depuisProduit(rouge), promoFin: '2090-01-05' }, rouge);
    expect(m).toEqual({ promoFin: '2090-01-05' });
    expect([modifArrivee(m, rouge, rouge), modifArrivee(m, rouge, { ...rouge, promoFin: '2090-01-05T23:59:59.999Z' })]).toEqual([false, true]);
  });
  it('sait si un envoi sans réponse est arrivé', () => {
    const m = versModif(changerTaille(depuisProduit(rouge), 'M', 7), rouge);
    const apres = { ...rouge, variantes: rouge.variantes.map((v) => (v.taille === 'M' ? { ...v, stock: 7 } : v)) };
    expect(modifArrivee(m, rouge, apres)).toBe(true);
    expect(modifArrivee(m, rouge, rouge)).toBe(false);
  });
});

describe('erreurs', () => {
  const options = { aujourdhui: '2026-12-24' };
  it('dit quoi faire à chaque étape', () => {
    expect(erreursDe(ficheVide('c'), 'photos')).toEqual({ photos: 'Ajoutez au moins une photo.' });
    expect(erreursDe(ficheVide(), 'infos')).toEqual({ nom: 'Donnez un nom à l’article.', categorieId: 'Choisissez une catégorie.', prix: 'Écrivez le prix.' });
    expect(erreursDe(ficheVide('c'), 'tailles')).toEqual({ tailles: 'Choisissez au moins une taille.' });
    expect(erreursDe(ficheVide('c'), 'tailles', { complet: false })).toEqual({});
  });
  it('refuse une promo trop chère, sans dernier jour ou déjà finie', () => {
    expect(erreursDe({ ...pleine, prixPromo: '15000' }, 'infos').prixPromo).toMatch(/plus bas/);
    expect(erreursDe({ ...pleine, prixPromo: '9000' }, 'infos', options)).toEqual({ promoFin: 'Choisissez le dernier jour de la promo.' });
    // Dit en même temps que le reste, pas une fois le reste corrigé.
    expect(erreursDe({ ...pleine, nom: '', prixPromo: '9000' }, 'infos', options)).toEqual({ nom: 'Donnez un nom à l’article.', promoFin: 'Choisissez le dernier jour de la promo.' });
    expect(erreursDe({ ...pleine, prixPromo: '9000', promoFin: '2026-12-23' }, 'infos', options)).toEqual({ promoFin: 'Choisissez aujourd’hui ou une date à venir.' });
    expect(erreursDe({ ...pleine, prixPromo: '9000', promoFin: '2026-12-24' }, 'infos', options)).toEqual({});
  });
  it('demande un nom pour chaque couleur', () => {
    const deux = (a: string, b: string) => erreursDe({ ...pleine, couleurs: [{ ...nouvelleCouleur(['S']), couleur: a }, { ...nouvelleCouleur(['S']), couleur: b }] }, 'tailles').tailles;
    expect([deux('Rouge', ''), deux('Rouge', 'rouge'), deux('Rouge', 'Bleu')]).toEqual(['Écrivez le nom de chaque couleur.', 'Deux couleurs portent le même nom.', undefined]);
  });
});

it('réduit une grande photo sans jamais agrandir une petite', () => {
  expect(dimensions(4000, 3000)).toEqual({ largeur: 1600, hauteur: 1200 });
  expect(dimensions(600, 800)).toEqual({ largeur: 600, hauteur: 800 });
});
