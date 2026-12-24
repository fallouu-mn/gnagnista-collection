import { useEffect } from 'react';
import { retirerRideau } from './shop/cadre/leverRideau';
import { EcranErreur } from './ui';

/** Dernier filet : un bogue, ou un fichier qui n'a pas pu se charger. */
export function PageErreur() {
  useEffect(retirerRideau, []);
  return <main><EcranErreur message="Cette page n’a pas pu s’afficher. Vérifiez votre connexion, puis réessayez." reessayer={() => location.reload()} /></main>;
}
