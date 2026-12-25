export const HEURE = 3_600_000;
export const JOUR = 24 * HEURE;

/** Le jour de Dakar, qui est celui d'UTC : "2026-12-24". */
export const jourDe = (date: Date) => date.toISOString().slice(0, 10);
export const debutDuJour = (date: Date) => new Date(`${jourDe(date)}T00:00:00.000Z`);
/** Les colonnes gardent l'heure UTC sans fuseau : on compare avec la même écriture, quel que soit le fuseau du serveur. */
export const sqlDate = (date: Date) => date.toISOString().slice(0, -1);
export const ilYA = (date: Date, ms: number) => new Date(date.getTime() - ms);
