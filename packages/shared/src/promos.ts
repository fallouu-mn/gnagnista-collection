/** La date de fin d'une promo : la même règle pour le formulaire et pour le serveur. Les jours sont ceux de Dakar, donc d'UTC. */
export const PROMO_SANS_FIN = 'Choisissez le dernier jour de la promo.';
export const PROMO_FIN_PASSEE = 'Choisissez aujourd’hui ou une date à venir.';

/** Le jour qu'il est à Dakar, "2026-12-24". */
export const jourDakar = (maintenant = new Date()): string => maintenant.toISOString().slice(0, 10);

/** Ce qui ne va pas avec le dernier jour d'une promo, ou null. Aujourd'hui convient : la promo dure jusqu'à 23 h 59. */
export function erreurFin(fin: string | null | undefined, aujourdhui = jourDakar()): string | null {
  if (!fin || !/^\d{4}-\d{2}-\d{2}$/.test(fin)) return PROMO_SANS_FIN;
  return fin < aujourdhui ? PROMO_FIN_PASSEE : null;
}

/** Les dates des boutons rapides. Aujourd'hui compte : « 3 jours » donnés le 24 finissent le 26 au soir. */
export function finsRapides(maintenant = new Date()): { nom: string; jour: string }[] {
  const [annee, mois, jour] = [maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate()];
  const le = (m: number, j: number) => jourDakar(new Date(Date.UTC(annee, m, j)));
  return [{ nom: '3 jours', jour: le(mois, jour + 2) }, { nom: '7 jours', jour: le(mois, jour + 6) }, { nom: 'Fin du mois', jour: le(mois + 1, 0) }];
}
