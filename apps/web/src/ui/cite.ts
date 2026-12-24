/** Des guillemets collés au texte par des espaces insécables : ils ne restent jamais seuls en fin de ligne. À utiliser pour tout « … » affiché. */
export const cite = (texte: string | number): string => `«\u00a0${texte}\u00a0»`;
