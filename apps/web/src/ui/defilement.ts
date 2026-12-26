import type { Location } from 'react-router';

/** Une page ouverte par une adresse porte toujours la clé « default ». Sans son chemin, elle reprendrait la position de la page précédente de l'onglet. */
export const cleDefilement = ({ key, pathname }: Location) => (key === 'default' ? pathname : key);

/** Où en était cette page, gardé par <ScrollRestoration /> pour l'onglet. 0 si on n'en sait rien. public/rideau.js l'efface quand le rideau joue. */
export function placeGardee(location: Location): number {
  try { return Number((JSON.parse(sessionStorage.getItem('react-router-scroll-positions') ?? '{}') as Record<string, number>)[cleDefilement(location)]) || 0; } catch { return 0; }
}
