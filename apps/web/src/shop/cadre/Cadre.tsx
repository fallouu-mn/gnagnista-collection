import { useEffect } from 'react';
import { ScrollRestoration, useLocation, useOutlet, useSearchParams } from 'react-router';
import { useVue } from '../commande/store';
import { useDevoilement } from '../composants/useDevoilement';
import { useProfondeur } from '../composants/useProfondeur';
import { Musique } from '../musique/Musique';
import { fermerPanier, suivreAutresOnglets, useTiroir } from '../panier/store';
import { cleDefilement, useCharge, useReduit } from '../../ui';
import '../shop.css';
import { PARAMETRE } from '../videos/etat';
import { useVisites } from '../visites/useVisites';
import { useParties } from './arrivee';
import { Barre } from './Barre';
import { Entete } from './Entete';
import { chargerCommande, chargerLecteur, chargerPanier, preparerLaSuite } from './pages';
import { Pied } from './Pied';
import { TransitionPages } from './TransitionPages';
import { useDirect } from './useDirect';
import { useReseau } from './useReseau';
import { WhatsAppFlottant } from './WhatsAppFlottant';

const evitement = (visible: boolean) => { document.getElementById('evitement')!.hidden = !visible; };

/** Ce qui entoure toutes les pages de la boutique, et ne bouge pas quand on passe de l'une à l'autre. */
export function Cadre() {
  useDevoilement();
  useReseau();
  useEffect(suivreAutresOnglets, []);
  // « Aller au contenu » est déjà dans index.html. L'espace vendeuse n'en a pas.
  useEffect(() => { evitement(true); return () => evitement(false); }, []);
  const page = useOutlet();
  const { pathname } = useLocation();
  useProfondeur(pathname);
  useVisites(pathname);
  useDirect(pathname);
  const parties = useParties(3);
  // Le bouton Retour du téléphone, panier ouvert : la page change et le tiroir se ferme.
  useEffect(() => fermerPanier, [pathname]);
  return (
    <div className="pb-[calc(var(--spacing-barre)+env(safe-area-inset-bottom))] tablette:pb-0">
      <Entete />
      {parties > 2 && <Musique />}
      {/* Avant la transition : la nouvelle page est déjà à la bonne hauteur quand l'animation commence. */}
      <ScrollRestoration getKey={cleDefilement} />
      <TransitionPages cle={pathname} reduit={useReduit()}>
        <main id="contenu" tabIndex={-1} className="outline-none">{page}</main>
        {parties > 1 && <Pied />}
      </TransitionPages>
      {parties > 0 && <Barre />}
      {parties > 2 && <><WhatsAppFlottant /><Tiroirs /></>}
    </div>
  );
}

/** Le panier, la commande et les vidéos arrivent après la page, avec les animations des panneaux. Touchés avant, ils s'ouvrent dès leur arrivée. */
function Tiroirs() {
  const Panier = useCharge(chargerPanier, useTiroir((s) => s.ouvert))?.Panier;
  const PanneauCommande = useCharge(chargerCommande, useVue((s) => s.panneau))?.PanneauCommande;
  const enVideo = useSearchParams()[0].has(PARAMETRE);
  const Lecteur = useCharge(chargerLecteur, enVideo)?.Lecteur;
  useEffect(preparerLaSuite, []);
  return <>{Lecteur && enVideo && <Lecteur />}{Panier && <Panier />}{PanneauCommande && <PanneauCommande />}</>;
}
