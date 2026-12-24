import type { Location } from 'react-router';

/** Une page ouverte par une adresse porte toujours la clé « default ». Sans son chemin, elle reprendrait la position de la page précédente de l'onglet. */
export const cleDefilement = ({ key, pathname }: Location) => (key === 'default' ? pathname : key);
