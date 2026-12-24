import type { Apropos } from '@gnagnista/shared';

/** Les champs du contrat qui restent vides. La boutique les cache. */
export const manquants = (a: Apropos): (keyof Apropos)[] => (Object.keys(a) as (keyof Apropos)[]).filter((c) => !a[c]?.trim());

/** 100 seulement quand tout est rempli. */
export function completion(a: Apropos): number {
  const n = Object.keys(a).length;
  return Math.floor(((n - manquants(a).length) / n) * 100);
}
