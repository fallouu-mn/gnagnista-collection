/** Requêtes TanStack de la boutique : même clé, même cache partout. Usage : useQuery(requetes.produit(slug)). */
import { keepPreviousData, QueryClient, queryOptions } from '@tanstack/react-query';
import type { FiltresProduits } from '@gnagnista/shared';
import { boutique } from './boutique';
import { ErreurAffichable } from './transport';

const MINUTE = 60_000;

export const creerCache = () => new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: MINUTE,
      // Une page introuvable ne se redemande pas ; une coupure, si.
      retry: (essais, erreur) => essais < 2 && !(erreur instanceof ErreurAffichable && erreur.statut >= 400 && erreur.statut < 500),
    },
  },
});

export const requetes = {
  produits: (filtres: FiltresProduits = {}) => queryOptions({
    queryKey: ['boutique', 'produits', filtres], queryFn: ({ signal }) => boutique.produits(filtres, signal), placeholderData: keepPreviousData,
  }),
  produit: (slug: string) => queryOptions({ queryKey: ['boutique', 'produit', slug], queryFn: ({ signal }) => boutique.produit(slug, signal) }),
  categories: () => queryOptions({ queryKey: ['boutique', 'categories'], queryFn: ({ signal }) => boutique.categories(signal) }),
  reglages: () => queryOptions({ queryKey: ['boutique', 'reglages'], queryFn: ({ signal }) => boutique.reglages(signal), staleTime: 5 * MINUTE }),
  aDeux: () => queryOptions({ queryKey: ['boutique', 'a-deux'], queryFn: ({ signal }) => boutique.aDeux(signal) }),
  avis: () => queryOptions({ queryKey: ['boutique', 'avis'], queryFn: ({ signal }) => boutique.avis(signal), staleTime: 5 * MINUTE }),
};
