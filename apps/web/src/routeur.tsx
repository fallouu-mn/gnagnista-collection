import { createBrowserRouter, type RouteObject } from 'react-router';
import { PageErreur } from './PageErreur';
import { routesBoutique } from './shop/routes';
import { Chargement } from './ui';

/** Page de démonstration des composants, en développement seulement. */
const vitrine: RouteObject[] = import.meta.env.DEV ? [{ path: '/ui', lazy: async () => ({ Component: (await import('./ui/Vitrine')).Vitrine }) }] : [];

export const routeur = createBrowserRouter([
  {
    ErrorBoundary: PageErreur,
    HydrateFallback: Chargement,
    children: [
      ...vitrine,
      // Chargé à part : une cliente ne télécharge jamais ce code. La session C écrit ses routes dans src/admin.
      { path: '/admin/*', lazy: async () => ({ Component: (await import('./admin')).Admin }) },
      ...routesBoutique,
    ],
  },
]);
