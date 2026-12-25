import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';
import { Cadre } from './cadre/Cadre';
import { PAGES } from './cadre/pages';

/** L'en-tête et la barre s'affichent tout de suite ; la page prend sa place quand son fichier arrive. Rien d'autre : le serveur l'envoie déjà avec l'adresse. */
const Place = () => <div className="min-h-[200svh]" />;
const page = <M,>(path: string, charger: () => Promise<M>, choisir: (m: M) => ComponentType): RouteObject => ({ path, HydrateFallback: Place, lazy: async () => ({ Component: choisir(await charger()) }) });

/** Routes de la boutique (session A). */
export const routesBoutique: RouteObject[] = [
  {
    Component: Cadre,
    children: [
      page('/', PAGES.accueil, (m) => m.Accueil),
      page('/boutique', PAGES.catalogue, (m) => m.Boutique),
      page('/promos', PAGES.catalogue, (m) => m.Promos),
      page('/produit/:slug', PAGES.produit, (m) => m.Produit),
      page('/a-propos', PAGES.apropos, (m) => m.APropos),
      page('/conditions', PAGES.conditions, (m) => m.Conditions),
      page('*', PAGES.introuvable, (m) => m.Introuvable),
    ],
  },
];
