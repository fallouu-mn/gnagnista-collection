/** Pourquoi un duo ne se montre pas, en mots simples. La règle vient de packages/shared. */
import { type Empechement, empechement, type ProduitAdmin } from '@gnagnista/shared';
import { cite } from '../../ui';
import { stockTotal } from '../produits/calculs';

const RAISONS: Record<Empechement, (nom: string) => string> = {
  SOLD_OUT: (n) => `${n} est ${cite('Sold out')}. Le duo reviendra tout seul quand vous remettrez du stock.`,
  MASQUE: (n) => `${n} est masqué. Le duo reviendra tout seul quand vous remettrez l’article en ligne.`,
  BROUILLON: (n) => `${n} n’est pas encore publié. Le duo se montrera dès que l’article sera en ligne.`,
  CORBEILLE: (n) => `${n} est à la corbeille. Restaurez l’article, ou choisissez-en un autre.`,
  SUPPRIME: () => 'Un de ses articles a été supprimé. Choisissez-en un autre.',
  SANS_PHOTO: (n) => `${n} n’a pas de photo. Ajoutez-en une à l’article, ou une photo des deux tenues ici.`,
};

/** Vide : rien n'empêche le duo de se montrer. Un article pas encore choisi ne compte pas. */
export function raisonsCachees(ids: string[], photo: string | null, produits: ProduitAdmin[]): string[] {
  return ids.filter(Boolean).flatMap((id) => {
    const p = produits.find((x) => x.id === id);
    const e = empechement(p && { statut: p.statut, stock: stockTotal(p), photos: p.medias.filter((m) => m.type === 'PHOTO').length }, photo);
    return e ? [RAISONS[e](cite(p?.nom ?? ''))] : [];
  });
}

/** Après le nom d'un article qui ne se vend pas en ce moment, dans la liste à choisir. */
export function etatCourt(p: ProduitAdmin): string {
  if (p.statut === 'EN_LIGNE') return stockTotal(p) > 0 ? '' : ' (Sold out)';
  return { BROUILLON: ' (brouillon)', MASQUE: ' (masqué)', ARCHIVE: ' (à la corbeille)' }[p.statut];
}
