import { useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';

/**
 * Filtres et recherche gardés dans l'adresse : au retour d'une fiche, la liste est comme on l'a laissée.
 * L'écran suit sa propre copie, à jour tout de suite. L'adresse change un instant plus tard : la suivre ferait revenir l'ancien filtre, ou perdre une lettre.
 */
export function useFiltres(): [URLSearchParams, (cle: string, valeur: string | undefined) => void] {
  const [adresse, changerAdresse] = useSearchParams();
  const { key, state } = useLocation();
  const [filtres, setFiltres] = useState(adresse);
  const [vue, setVue] = useState(key);
  if (key !== vue) {
    setVue(key);
    // Un autre lien vers le même écran, comme l'onglet : là, c'est l'adresse qui décide.
    if (!(state as { filtre?: boolean } | null)?.filtre) setFiltres(adresse);
  }
  const regler = (cle: string, valeur: string | undefined) => {
    const n = new URLSearchParams(filtres);
    if (valeur) n.set(cle, valeur);
    else n.delete(cle);
    setFiltres(n);
    changerAdresse(n, { replace: true, preventScrollReset: true, state: { filtre: true } });
  };
  return [filtres, regler];
}
