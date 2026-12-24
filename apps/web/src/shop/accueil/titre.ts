/** Coupe une phrase en deux lignes proches : « Entrez, on » et « vous habille ». */
export function deuxLignes(phrase: string): string[] {
  const mots = phrase.trim().split(/\s+/);
  if (mots.length < 2) return [mots[0] ?? ''];
  const coupes = mots.slice(1).map((_, i) => [mots.slice(0, i + 1).join(' '), mots.slice(i + 1).join(' ')]);
  return coupes.reduce((a, b) => (Math.abs(b[0]!.length - b[1]!.length) < Math.abs(a[0]!.length - a[1]!.length) ? b : a));
}

/** Où en est l'écriture. `attente` : le temps avant la lettre suivante. */
export interface Ecriture { phrase: number; lettres: number; sens: 1 | -1; attente: number }
export const DEBUT: Ecriture = { phrase: 0, lettres: 0, sens: 1, attente: 700 };

export function lettreSuivante(e: Ecriture, phrases: string[], hasard = Math.random()): Ecriture {
  const longueur = deuxLignes(phrases[e.phrase % phrases.length]!).join('').length;
  // Une seule phrase : elle reste écrite.
  if (phrases.length === 1 && e.lettres >= longueur) return e;
  const lettres = Math.min(e.lettres + e.sens, longueur);
  if (e.sens === 1 && lettres === longueur) return { ...e, lettres, sens: -1, attente: 2600 };
  if (e.sens === -1 && lettres <= 0) return { phrase: (e.phrase + 1) % phrases.length, lettres: 0, sens: 1, attente: 350 };
  return { ...e, lettres, attente: e.sens === 1 ? 80 + hasard * 45 : 26 };
}
