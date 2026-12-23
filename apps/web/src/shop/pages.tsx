import type { ReactNode } from 'react';
import { BoutonLien } from '../ui';

/** Pages vides du socle : la session A les remplace. */
function PageVide({ titre, children }: { titre: string; children?: ReactNode }) {
  return (
    <main className="page py-24">
      <title>{`${titre} | Gnagnista Collection`}</title>
      <h1 className="text-geant">{titre}</h1>
      {children}
    </main>
  );
}

export const Accueil = () => <PageVide titre="Accueil" />;
export const Boutique = () => <PageVide titre="Boutique" />;
export const Promos = () => <PageVide titre="Promos" />;
export const Produit = () => <PageVide titre="Produit" />;
export const APropos = () => <PageVide titre="À propos" />;
export const Introuvable = () => (
  <PageVide titre="Page introuvable">
    <BoutonLien to="/boutique" className="mt-8">Revenir à la boutique</BoutonLien>
  </PageVide>
);
