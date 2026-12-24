import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { messageErreur } from '../donnees';
import { Bouton } from '../../ui';

/** Chargement, erreur, puis contenu. Un contenu déjà lu reste visible si une relecture échoue. */
export function Attente<T>({ requete, children }: { requete: UseQueryResult<T>; children: (donnees: T) => ReactNode }) {
  if (requete.data !== undefined) return children(requete.data);
  if (!requete.isError) return <p role="status" className="py-8 text-doux">Chargement…</p>;
  return (
    <div role="alert" className="grid justify-items-start gap-4 py-8">
      <p>{messageErreur(requete.error)}</p>
      <Bouton variante="noir" enCours={requete.isFetching} onClick={() => { void requete.refetch(); }}>Réessayer</Bouton>
    </div>
  );
}

export const Vide = ({ children }: { children: ReactNode }) => <div className="py-7">{children}</div>;
