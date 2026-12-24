import { useReducedMotion } from 'motion/react';
import { ScrollRestoration, useLocation, useOutlet } from 'react-router';
import { useDevoilement } from '../composants/useDevoilement';
import { Panier } from '../panier/Panier';
import '../shop.css';
import { Barre } from './Barre';
import { Entete } from './Entete';
import { Pied } from './Pied';
import { TransitionPages } from './TransitionPages';
import { WhatsAppFlottant } from './WhatsAppFlottant';

/** Ce qui entoure toutes les pages de la boutique, et ne bouge pas quand on passe de l'une à l'autre. */
export function Cadre() {
  useDevoilement();
  const page = useOutlet();
  const { pathname } = useLocation();
  return (
    <div className="pb-[calc(var(--spacing-barre)+env(safe-area-inset-bottom))] tablette:pb-0">
      <a href="#contenu" className="sr-only z-60 bg-blanc focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:p-3 focus:font-semibold">Aller au contenu</a>
      <Entete />
      {/* Avant la transition : la nouvelle page est déjà à la bonne hauteur quand l'animation commence. */}
      <ScrollRestoration />
      <TransitionPages cle={pathname} reduit={useReducedMotion() ?? false}>
        <main id="contenu" tabIndex={-1} className="outline-none">{page}</main>
        <Pied />
      </TransitionPages>
      <WhatsAppFlottant />
      <Barre />
      <Panier />
    </div>
  );
}
