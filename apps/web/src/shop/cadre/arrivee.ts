import { useEffect, useState } from 'react';
import { auRepos } from '../outils';

let premiere = true;

/** Première arrivée, avec ou sans rideau : la page se pose morceau par morceau, quand le téléphone a un moment. D'un seul bloc, il resterait figé. Ensuite, tout vient d'un coup. `jusque` : la dernière partie permise pour l'instant. */
export function useParties(total: number, jusque = total): number {
  const [parties, setParties] = useState(() => (premiere ? 0 : total));
  useEffect(() => {
    if (parties === total) { premiere = false; return; }
    if (parties >= jusque) return;
    return auRepos(() => setParties(parties + 1));
  }, [parties, total, jusque]);
  return parties;
}
