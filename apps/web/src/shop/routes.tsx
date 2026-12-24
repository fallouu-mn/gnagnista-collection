import type { RouteObject } from 'react-router';
import { Cadre } from './cadre/Cadre';
import { APropos, Accueil, Boutique, Introuvable, Produit, Promos } from './pages';

/** Routes de la boutique (session A). */
export const routesBoutique: RouteObject[] = [
  {
    Component: Cadre,
    children: [
      { path: '/', Component: Accueil },
      { path: '/boutique', Component: Boutique },
      { path: '/promos', Component: Promos },
      { path: '/produit/:slug', Component: Produit },
      { path: '/a-propos', Component: APropos },
      { path: '*', Component: Introuvable },
    ],
  },
];
