/** Les ventes, comptées de la même façon par le serveur et par les données d'exemple. Les jours sont ceux de Dakar, donc d'UTC. */
import type { VenteHorsSite, Ventes } from './contrat';
import type { Moyen } from './paiement';
import { total } from './prix';
import type { Statut } from './schemas';

export const PERIODES_VENTES = ['jour', 'semaine', 'mois', 'mois-precedent'] as const;
export type PeriodeVentes = (typeof PERIODES_VENTES)[number];

/** Les seuls statuts qui comptent. Une commande annulée sort donc du total. */
export const STATUTS_VENDUS = ['CONFIRMEE', 'LIVREE'] as const satisfies readonly Statut[];

const JOUR = 86_400_000;

/** `fin` n'est pas comprise : c'est le premier instant d'après. « 7 jours » compte aujourd'hui. */
export function bornesVentes(periode: PeriodeVentes, maintenant = new Date()): { debut: Date; fin: Date } {
  const [annee, mois, jour] = [maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate()];
  const demain = new Date(Date.UTC(annee, mois, jour + 1));
  if (periode === 'jour') return { debut: new Date(Date.UTC(annee, mois, jour)), fin: demain };
  if (periode === 'semaine') return { debut: new Date(Date.UTC(annee, mois, jour - 6)), fin: demain };
  if (periode === 'mois') return { debut: new Date(Date.UTC(annee, mois, 1)), fin: demain };
  return { debut: new Date(Date.UTC(annee, mois - 1, 1)), fin: new Date(Date.UTC(annee, mois, 1)) };
}

export interface CommandeVendue {
  paiement: Moyen | null;
  /** `produitId` vaut null quand l'article ou la taille n'existe plus. */
  lignes: { produitId: string | null; nom: string; prixUnitaire: number; quantite: number }[];
}

/** `commandes` et `horsSite` sont déjà ceux de la période. Tout est hors livraison. */
export function compterVentes(periode: PeriodeVentes, commandes: CommandeVendue[], horsSite: (VenteHorsSite & { produitId: string | null })[], maintenant = new Date()): Ventes {
  const { debut, fin } = bornesVentes(periode, maintenant);
  const lignes = commandes.flatMap((c) => c.lignes);
  const pieces = (l: { quantite: number }[]) => l.reduce((n, x) => n + x.quantite, 0);
  const par = (moyen: Moyen | null) => {
    const siennes = commandes.filter((c) => c.paiement === moyen);
    return { total: total(siennes.flatMap((c) => c.lignes)), commandes: siennes.length };
  };
  const directes = horsSite.map(({ produitId, nom, prixUnitaire }) => ({ produitId, nom, prixUnitaire, quantite: 1 }));
  const site = { total: total(lignes), commandes: commandes.length, pieces: pieces(lignes), moyens: { WAVE: par('WAVE'), ORANGE_MONEY: par('ORANGE_MONEY'), AUTRE: par(null) } };
  const dehors = { total: total(directes), pieces: directes.length, ventes: horsSite.map(({ produitId: _produitId, ...v }) => v) };
  return {
    periode, debut: debut.toISOString().slice(0, 10), fin: new Date(fin.getTime() - JOUR).toISOString().slice(0, 10),
    total: site.total + dehors.total, pieces: site.pieces + dehors.pieces, site, horsSite: dehors, articles: classer([...lignes, ...directes]),
  };
}

/** Les plus vendus d'abord. Une ligne sans article rejoint celui qui porte le même nom : une taille effacée ne coupe pas l'article en deux. */
function classer(lignes: CommandeVendue['lignes']): Ventes['articles'] {
  const articles: Ventes['articles'] = [];
  for (const l of [...lignes].sort((a, b) => Number(a.produitId === null) - Number(b.produitId === null))) {
    let a = articles.find((x) => (l.produitId === null ? x.nom === l.nom : x.produitId === l.produitId));
    if (!a) articles.push(a = { produitId: l.produitId, nom: l.nom, pieces: 0, total: 0 });
    a.pieces += l.quantite;
    a.total += l.prixUnitaire * l.quantite;
  }
  return articles.sort((a, b) => b.pieces - a.pieces || b.total - a.total || a.nom.localeCompare(b.nom, 'fr'));
}
