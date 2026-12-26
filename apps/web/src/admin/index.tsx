import { useQuery } from '@tanstack/react-query';
import { Route, Routes } from 'react-router';
import { BoutonLien, Chargement, EcranErreur } from '../ui';
import { TableauDeBord } from './accueil/TableauDeBord';
import { Alertes } from './alertes/Alertes';
import { PageApropos } from './apropos/APropos';
import { Categorie } from './categories/Categorie';
import { Categories } from './categories/Categories';
import { Commande } from './commandes/Commande';
import { Commandes } from './commandes/Commandes';
import { Cadre } from './cadre/Cadre';
import { Connexion } from './cadre/Connexion';
import { Plus } from './cadre/Plus';
import { sessionInterrompue, useSurveillance } from './cadre/session';
import { Page } from './composants/Page';
import { messageErreur, requetes } from './donnees';
import { ModifierFiche, NouvelleFiche } from './fiche/Fiche';
import { Corbeille } from './produits/Corbeille';
import { Produit } from './produits/Produit';
import { Produits } from './produits/Produits';
import { Promos } from './promos/Promos';
import { ReglerPromo } from './promos/ReglerPromo';
import { ListeVideos } from './videos/ListeVideos';
import { ModifierVideo, NouvelleVideo } from './videos/FicheVideo';
import { Ventes } from './ventes/Ventes';
import { Visites } from './visites/Visites';
import { Visiteuse } from './visites/Visiteuse';
import { PageAccueil } from './reglages/PageAccueil';
import { Reglages } from './reglages/Reglages';
import { ModifierAvis, NouvelAvisClient } from './temoignages/Avis';
import { Temoignages } from './temoignages/Temoignages';

/** Entrée de l'espace vendeuse. Sans session, la page de connexion prend la place de tous les écrans. */
export function Admin() {
  const moi = useQuery(requetes.moi());
  useSurveillance(moi.data === undefined ? undefined : moi.data !== null);
  if (moi.data === undefined) return moi.isError ? <EcranErreur message={messageErreur(moi.error)} reessayer={() => { void moi.refetch(); }} /> : <Chargement />;
  const interrompue = moi.data === null && sessionInterrompue();
  if (moi.data === null && !interrompue) return <Connexion />;
  return <>
    {interrompue && <Connexion />}
    <div hidden={interrompue}><Ecrans /></div>
  </>;
}

function Ecrans() {
  return (
    <Routes>
      <Route element={<Cadre />}>
        <Route index element={<TableauDeBord />} />
        <Route path="alertes" element={<Alertes />} />
        <Route path="produits" element={<Produits />} />
        <Route path="produits/corbeille" element={<Corbeille />} />
        <Route path="produits/nouveau" element={<NouvelleFiche />} />
        <Route path="produits/:id/modifier" element={<ModifierFiche />} />
        <Route path="produits/:id" element={<Produit />} />
        <Route path="commandes" element={<Commandes />} />
        <Route path="commandes/:id" element={<Commande />} />
        <Route path="ventes" element={<Ventes />} />
        <Route path="promos" element={<Promos />} />
        <Route path="promos/regler" element={<ReglerPromo />} />
        <Route path="categories" element={<Categories />} />
        <Route path="categories/:id" element={<Categorie />} />
        <Route path="apropos" element={<PageApropos />} />
        <Route path="temoignages" element={<Temoignages />} />
        <Route path="temoignages/nouveau" element={<NouvelAvisClient />} />
        <Route path="temoignages/:id" element={<ModifierAvis />} />
        <Route path="videos" element={<ListeVideos />} />
        <Route path="videos/nouvelle" element={<NouvelleVideo />} />
        <Route path="videos/:id" element={<ModifierVideo />} />
        <Route path="reglages" element={<Reglages />} />
        <Route path="reglages/accueil" element={<PageAccueil />} />
        <Route path="visites" element={<Visites />} />
        <Route path="visites/:id" element={<Visiteuse />} />
        <Route path="plus" element={<Plus />} />
        <Route path="*" element={<Introuvable />} />
      </Route>
    </Routes>
  );
}

function Introuvable() {
  return (
    <Page titre="Page introuvable" parent="/admin">
      <p className="my-6">Cet écran n’existe pas, ou plus.</p>
      <BoutonLien to="/admin">Revenir à l’accueil</BoutonLien>
    </Page>
  );
}
