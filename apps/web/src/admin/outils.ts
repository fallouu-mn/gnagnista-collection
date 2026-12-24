/** Petites fonctions d'écriture, sans dépendance à l'écran. Les heures sont celles de Dakar. */
const FUSEAU = 'Africa/Dakar';
const enJour = new Intl.DateTimeFormat('fr-CA', { timeZone: FUSEAU, dateStyle: 'short' });
const enHeure = new Intl.DateTimeFormat('fr-FR', { timeZone: FUSEAU, hour: 'numeric', minute: '2-digit', hourCycle: 'h23' });
const enDate = new Intl.DateTimeFormat('fr-FR', { timeZone: FUSEAU, day: 'numeric', month: 'long' });

export const JOUR = 86_400_000;

/** "2026-12-24" */
export const jourDe = (d: Date | string): string => enJour.format(new Date(d));
/** "14 h 02" */
export const heure = (d: Date | string): string => {
  const parts = enHeure.formatToParts(new Date(d));
  const lire = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${Number(lire('hour'))} h ${lire('minute').padStart(2, '0')}`;
};
/** "24 décembre" */
export const dateLongue = (d: Date | string): string => enDate.format(new Date(d));

/** "Aujourd'hui, 14 h 02", "Hier, 9 h 30" ou "20 décembre, 18 h 05" */
export function quand(d: Date | string, maintenant = new Date()): string {
  const jour = jourDe(d);
  const nom = jour === jourDe(maintenant) ? 'Aujourd’hui' : jour === jourDe(new Date(maintenant.getTime() - JOUR)) ? 'Hier' : dateLongue(d);
  return `${nom}, ${heure(d)}`;
}

/** pluriel(1, 'pièce') : "1 pièce". pluriel(3, 'pièce') : "3 pièces". */
export const pluriel = (n: number, un: string, plusieurs = `${un}s`): string => `${n} ${n > 1 ? plusieurs : un}`;

/** Pour commencer une phrase : "taille M" devient "Taille M". */
export const majuscule = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

export const sansAccent = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Ne garde que les chiffres d'une saisie : "15 000 F" devient 15000, et "" devient null. */
export function entier(saisie: string): number | null {
  const chiffres = saisie.replace(/\D/g, '').slice(0, 9);
  return chiffres ? Number(chiffres) : null;
}
