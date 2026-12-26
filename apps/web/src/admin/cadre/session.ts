import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { admin } from '../../donnees/admin';
import { ErreurAffichable } from '../../donnees/transport';
import { requetes } from '../donnees';

/** Lue par la boutique pour le point rose de l'icône de compte. Elle ne donne aucun droit. */
const MARQUE = 'gc-vendeuse';
const marquer = (connectee: boolean) => {
  try {
    if (connectee) localStorage.setItem(MARQUE, '1');
    else localStorage.removeItem(MARQUE);
  } catch { /* navigation privée : pas de point rose */ }
};

/** La session s'est finie pendant que la vendeuse travaillait : ses écrans l'attendent sous la page de connexion. */
let interrompue = false;
export const sessionInterrompue = (): boolean => interrompue;

export function ouvrir(cache: QueryClient, session: { email: string }): void {
  marquer(true);
  cache.setQueryData(requetes.moi().queryKey, session);
  if (interrompue) void cache.invalidateQueries({ queryKey: ['admin'], predicate: (q) => q.queryKey[1] !== 'moi' });
  interrompue = false;
}

export async function fermer(cache: QueryClient): Promise<void> {
  await admin.deconnexion();
  marquer(false);
  interrompue = false;
  cache.setQueryData(requetes.moi().queryKey, null);
  // Rien de la vendeuse ne reste en mémoire après son départ.
  cache.removeQueries({ queryKey: ['admin'], predicate: (q) => q.queryKey[1] !== 'moi' });
}

const refusee = (e: unknown) => e instanceof ErreurAffichable && e.statut === 401;

/** Session finie pendant le travail : la page de connexion s'affiche, à la même adresse, et la saisie en cours est gardée. */
export function useSurveillance(connectee: boolean | undefined): void {
  const cache = useQueryClient();
  useEffect(() => { if (connectee !== undefined) marquer(connectee); }, [connectee]);
  useEffect(() => {
    const finir = () => {
      if (cache.getQueryData(requetes.moi().queryKey)) interrompue = true;
      cache.setQueryData(requetes.moi().queryKey, null);
    };
    const arrets = [
      cache.getQueryCache().subscribe((e) => { if (e.type === 'updated' && e.action.type === 'error' && refusee(e.action.error)) finir(); }),
      cache.getMutationCache().subscribe((e) => { if (e.type === 'updated' && e.action.type === 'error' && refusee(e.action.error)) finir(); }),
    ];
    return () => arrets.forEach((a) => a());
  }, [cache]);
}
