import { detailTaille, type ProduitDetail, type Variante } from '@gnagnista/shared';
import { trierTailles } from '../catalogue/filtres';

export interface Couleur { nom: string; code: string | null }

export const couleursDe = (variantes: Variante[]): Couleur[] => [...new Map(variantes.map((v) => [v.couleur, { nom: v.couleur, code: v.codeCouleur }])).values()];

/** Les tailles d'une couleur, dans l'ordre de l'étiquette. */
export function taillesDe(variantes: Variante[], couleur: string): Variante[] {
  const siennes = variantes.filter((v) => v.couleur === couleur);
  return trierTailles(siennes.map((v) => v.taille)).map((t) => siennes.find((v) => v.taille === t)!);
}

/** Ce qui est déjà choisi à l'ouverture : la première couleur en stock, et la taille s'il n'y en a qu'une. */
export function choixDeDepart(variantes: Variante[]): { couleur: string; taille: string | null } {
  const couleur = (variantes.find((v) => v.stock > 0) ?? variantes[0])?.couleur ?? '';
  const tailles = taillesDe(variantes, couleur);
  return { couleur, taille: tailles.length === 1 ? tailles[0]!.taille : null };
}

/** L'article entier est parti : la cliente demande son retour, sans choisir de taille. */
export const messageRetour = (p: Pick<ProduitDetail, 'nom'>) => `Bonjour, pouvez-vous me prévenir quand ${p.nom} revient ?`;

/** « rouge » ne se dit que s'il y a plusieurs couleurs. */
export const messagePrevenir = (p: Pick<ProduitDetail, 'nom' | 'variantes'>, v: Variante) =>
  `Bonjour, pouvez-vous me prévenir quand ${p.nom} revient en ${detailTaille(v.taille)}${couleursDe(p.variantes).length > 1 ? `, ${v.couleur}` : ''} ?`;
