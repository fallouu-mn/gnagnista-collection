import { useReducedMotion } from 'motion/react';
import { useEffect } from 'react';
import { ScrollRestoration, useLocation, useOutlet } from 'react-router';
import { PanneauCommande } from '../commande/PanneauCommande';
import { useDevoilement } from '../composants/useDevoilement';
import { useProfondeur } from '../composants/useProfondeur';
import { Musique } from '../musique/Musique';
import { Panier } from '../panier/Panier';
import { fermerPanier, suivreAutresOnglets } from '../panier/store';
import { cleDefilement } from '../../ui';
import '../shop.css';
import { useVisites } from '../visites/useVisites';
import { useParties } from './arrivee';
import { Barre } from './Barre';
import { Entete } from './Entete';
import { Pied } from './Pied';
import { TransitionPages } from './TransitionPages';
import { useReseau } from './useReseau';
import { WhatsAppFlottant } from './WhatsAppFlottant';

/** Ce qui entoure toutes les pages de la boutique, et ne bouge pas quand on passe de l'une à l'autre. */
export function Cadre() {
  useDevoilement();
  useReseau();
  useEffect(suivreAutresOnglets, []);
  const page = useOutlet();
  const { pathname } = useLocation();
  useProfondeur(pathname);
  useVisites(pathname);
  const parties = useParties(3);
  // Le bouton Retour du téléphone, panier ouvert : la page change et le tiroir se ferme.
  useEffect(() => fermerPanier, [pathname]);
  return (
    <div className="pb-[calc(var(--spacing-barre)+env(safe-area-inset-bottom))] tablette:pb-0">
      <a href="#contenu" className="sr-only z-60 bg-blanc focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:p-3 focus:font-semibold">Aller au contenu</a>
      <Entete />
      {/* Avant la transition : la nouvelle page est déjà à la bonne hauteur quand l'animation commence. */}
      <ScrollRestoration getKey={cleDefilement} />
      <TransitionPages cle={pathname} reduit={useReducedMotion() ?? false}>
        <main id="contenu" tabIndex={-1} className="outline-none">{page}</main>
        {parties > 1 && <Pied />}
      </TransitionPages>
      {parties > 0 && <Barre />}
      {parties > 2 && <><WhatsAppFlottant /><Musique /><Panier /><PanneauCommande /></>}
    </div>
  );
}
