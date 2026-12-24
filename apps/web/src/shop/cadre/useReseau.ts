import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from '../../ui';

const CLE = 'reseau';

/** Prévient quand la connexion tombe, et le dit quand elle revient. */
export function useReseau(): void {
  const cache = useQueryClient();
  useEffect(() => {
    const perdue = () => toast({ cle: CLE, erreur: true, texte: 'Pas de connexion. Votre panier est conservé.', action: { texte: 'Réessayer', faire: () => { if (navigator.onLine) void cache.refetchQueries({ type: 'active' }); else perdue(); } } });
    const revenue = () => toast({ cle: CLE, texte: 'La connexion est revenue.' });
    addEventListener('offline', perdue);
    addEventListener('online', revenue);
    return () => { removeEventListener('offline', perdue); removeEventListener('online', revenue); };
  }, [cache]);
}
