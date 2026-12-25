/** « À porter à deux » : la seule règle qui dit si un duo se montre, pour le serveur, l'admin et les exemples. */
import type { ADeux, ADeuxReglage, DuoChoisi, Point, ProduitCarte, StatutProduit } from './contrat';

export const DUOS_MAX = 2;

/** Les textes de départ. La vendeuse peut les changer. */
export const A_DEUX_DEPART: ADeuxReglage = {
  visible: true,
  titre: 'À porter à deux',
  phrase: 'Deux articles qui vont bien ensemble. Prenez les deux, ou partagez avec votre amie.',
  duos: [],
};

/** Tant que la vendeuse n'a pas placé les boutons : un sur chaque moitié de ce qui se voit de la photo, sous les visages. */
export const POINTS_DEPART: [Point, Point] = [{ x: 25, y: 44 }, { x: 75, y: 44 }];

export type Empechement = 'SUPPRIME' | 'CORBEILLE' | 'MASQUE' | 'BROUILLON' | 'SOLD_OUT' | 'SANS_PHOTO';

/** Pourquoi cet article empêche son duo de se montrer. null : rien ne l'empêche. */
export function empechement(p: { statut: StatutProduit; stock: number; photos: number } | undefined, photoDuDuo: string | null): Empechement | null {
  if (!p) return 'SUPPRIME';
  if (p.statut === 'ARCHIVE') return 'CORBEILLE';
  if (p.statut !== 'EN_LIGNE') return p.statut;
  if (p.stock <= 0) return 'SOLD_OUT';
  return photoDuDuo || p.photos > 0 ? null : 'SANS_PHOTO';
}

/** Ce que la boutique reçoit. `enLigne` : les cartes des articles en ligne, au moins ceux des duos. */
export function montrerADeux({ visible, titre, phrase, duos }: ADeuxReglage, enLigne: ProduitCarte[]): ADeux {
  const montrable = ({ produits, ...duo }: DuoChoisi) => {
    const [a, b] = produits.map((id) => enLigne.find((p) => p.id === id));
    const libre = (p: ProduitCarte | undefined): p is ProduitCarte => empechement(p && { statut: 'EN_LIGNE', stock: p.stockTotal, photos: p.photos.length }, duo.photo) === null;
    return libre(a) && libre(b) ? [{ ...duo, produits: [a, b] as [ProduitCarte, ProduitCarte] }] : [];
  };
  return { titre, phrase, duos: visible ? duos.flatMap(montrable) : [] };
}
