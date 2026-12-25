import { describe, expect, it } from 'vitest';
import { ADeuxSchema, AccueilSchema, empechement, montrerADeux } from '../src';
import { ACCUEIL_EXEMPLE, CATEGORIES_EXEMPLE, produitsExemple, versCarte } from '../src/exemples';

const { aDeux } = ACCUEIL_EXEMPLE;
const cartes = (changer: (p: ReturnType<typeof produitsExemple>) => void = () => {}) => {
  const produits = produitsExemple();
  changer(produits);
  return produits.filter((p) => p.statut === 'EN_LIGNE').map((p) => versCarte(p, CATEGORIES_EXEMPLE, 2));
};
const noms = (r = montrerADeux(aDeux, cartes())) => r.duos.map((d) => [d.nom, ...d.produits.map((p) => p.id)]);

describe('à porter à deux', () => {
  it('montre les duos choisis, dans leur ordre, avec les cartes des articles', () => {
    expect(noms()).toEqual([['Rouge et marine', 'ex-rouge', 'ex-marine'], ['Jaune et cacao', 'ex-jaune', 'ex-marron']]);
  });
  it('retire un duo dès qu’un article est vendu, masqué ou disparu, et le remet avec le stock', () => {
    const reste = [['Jaune et cacao', 'ex-jaune', 'ex-marron']];
    expect(noms(montrerADeux(aDeux, cartes((p) => p[2]!.variantes.forEach((v) => { v.stock = 0; }))))).toEqual(reste);
    expect(noms(montrerADeux(aDeux, cartes((p) => { p[0]!.statut = 'MASQUE'; })))).toEqual(reste);
    expect(noms(montrerADeux(aDeux, cartes((p) => { p.splice(0, 1); })))).toEqual(reste);
    expect(noms(montrerADeux(aDeux, cartes((p) => p[2]!.variantes.forEach((v, i) => { v.stock = i ? 0 : 1; }))))).toHaveLength(2);
  });
  it('sans photo du duo, demande une photo à chaque article', () => {
    const sansPhoto = { ...aDeux, duos: [{ ...aDeux.duos[0]!, photo: null }] };
    expect(noms(montrerADeux(sansPhoto, cartes()))).toHaveLength(1);
    expect(noms(montrerADeux(sansPhoto, cartes((p) => { p[0]!.medias = []; })))).toEqual([]);
  });
  it('ne montre rien si la section est éteinte', () => {
    expect(montrerADeux({ ...aDeux, visible: false }, cartes()).duos).toEqual([]);
  });
  it('dit ce qui empêche un article', () => {
    const p = { statut: 'EN_LIGNE', stock: 1, photos: 1 } as const;
    expect([
      empechement(p, null), empechement(undefined, null), empechement({ ...p, statut: 'ARCHIVE' }, null), empechement({ ...p, statut: 'MASQUE' }, null),
      empechement({ ...p, statut: 'BROUILLON' }, null), empechement({ ...p, stock: 0 }, 'photo'), empechement({ ...p, photos: 0 }, null), empechement({ ...p, photos: 0 }, 'photo'),
    ]).toEqual([null, 'SUPPRIME', 'CORBEILLE', 'MASQUE', 'BROUILLON', 'SOLD_OUT', 'SANS_PHOTO', null]);
  });
});

describe('ce que la vendeuse enregistre', () => {
  const [duo] = aDeux.duos;
  const refus = (m: object) => ADeuxSchema.safeParse({ ...aDeux, duos: [{ ...duo, ...m }] }).error?.issues[0]?.message;
  it('demande un nom et deux articles différents, deux duos au plus', () => {
    expect(ADeuxSchema.safeParse(aDeux).success).toBe(true);
    expect(refus({ nom: ' ' })).toBe('Donnez un nom court au duo.');
    expect(refus({ produits: ['ex-rouge', ''] })).toBe('Choisissez les deux articles.');
    expect(refus({ produits: ['ex-rouge', 'ex-rouge'] })).toBe('Choisissez deux articles différents.');
    expect(refus({ points: [{ x: -1, y: 0 }, { x: 0, y: 0 }] })).toBeDefined();
    expect(ADeuxSchema.safeParse({ ...aDeux, duos: [duo, duo, duo] }).success).toBe(false);
    expect(ADeuxSchema.safeParse({ ...aDeux, titre: '' }).error?.issues[0]?.message).toBe('Écrivez le titre de la section.');
  });
  it('accepte les vidéos et les phrases sans les duos', () => {
    expect(AccueilSchema.parse({ videos: [], phrases: [] })).toEqual({ videos: [], phrases: [] });
  });
});
