import type { Ventes } from '@gnagnista/shared';

const enMois = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', month: 'long' });

/** À lire après « 3 pièces vendues ». */
export function nomPeriode({ periode, debut }: Pick<Ventes, 'periode' | 'debut'>): string {
  if (periode === 'jour') return 'aujourd’hui';
  if (periode === 'semaine') return 'sur 7\u00a0jours';
  return `en ${enMois.format(new Date(`${debut}T12:00:00Z`))}`;
}

/** Une part très petite ne s'écrit pas « 0 % ». */
export function pourCent(part: number, sur: number): string {
  const n = sur > 0 ? (part / sur) * 100 : 0;
  return n > 0 && n < 1 ? 'moins de 1 %' : `${Math.round(n)} %`;
}
