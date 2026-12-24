import type { ReactNode } from 'react';
import { BoutonLien } from '../ui';
import { Titre } from './composants/Titre';

/** Pages encore vides : chaque étape en remplace une. */
function PageVide({ titre, children }: { titre: string; children?: ReactNode }) {
  return (
    <section className="page min-h-[80svh] pt-[calc(12px+clamp(34px,5vw,70px))] pb-[90px] tablette:pt-[clamp(34px,5vw,70px)]">
      <title>{`${titre} | Gnagnista Collection`}</title>
      <Titre niveau="h1" lignes={[titre]} className="text-geant" />
      {children}
    </section>
  );
}

export const Accueil = () => <PageVide titre="Accueil" />;
export const Boutique = () => <PageVide titre="Boutique" />;
export const Promos = () => <PageVide titre="Promos" />;
export const Produit = () => <PageVide titre="Produit" />;
export const APropos = () => <PageVide titre="À propos" />;
export const Introuvable = () => (
  <PageVide titre="Page introuvable">
    <p className="mt-4 text-xl">Cette adresse ne mène nulle part. L’article a peut-être été retiré.</p>
    <BoutonLien to="/boutique" className="mt-8">Revenir à la boutique</BoutonLien>
  </PageVide>
);
