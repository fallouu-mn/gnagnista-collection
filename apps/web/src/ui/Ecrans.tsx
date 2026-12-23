import type { ReactNode } from 'react';
import { Bouton } from './Bouton';

/** Les trois états que chaque écran doit prévoir, en plus de son contenu. */
export function Chargement({ texte = 'Chargement…' }: { texte?: string }) {
  return <p role="status" className="page py-24 text-center text-doux">{texte}</p>;
}

export function EcranVide({ children }: { children: ReactNode }) {
  return <div className="page py-12 text-xl">{children}</div>;
}

export function EcranErreur({ message, reessayer }: { message: string; reessayer?: () => void }) {
  return (
    <div role="alert" className="page grid justify-items-start gap-6 py-24">
      <p className="text-xl">{message}</p>
      {reessayer && <Bouton variante="noir" onClick={reessayer}>Réessayer</Bouton>}
    </div>
  );
}
