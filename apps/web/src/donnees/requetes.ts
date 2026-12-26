/** Requêtes TanStack de la boutique : même clé, même cache partout. Usage : useQuery(requetes.produit(slug)). */
import { keepPreviousData, QueryClient, queryOptions } from '@tanstack/react-query';
import type { FiltresProduits } from '@gnagnista/shared';
import { boutique } from './boutique';
import { ErreurAffichable } from './transport';

export const creerCache = () => new QueryClient({
  defaultOptions: {
    queries: {
      // Une page introuvable ne se redemande pas ; une coupure, si.
      retry: (essais, erreur) => essais < 2 && !(erreur instanceof ErreurAffichable && erreur.statut >= 400 && erreur.statut < 500),
    },
  },
});

/** Rien n'est redemandé pour rien : c'est le numéro de la boutique qui dit quand relire (shop/cadre/useDirect.ts). */
const DIRECT = { staleTime: Infinity } as const;

export const requetes = {
  produits: (filtres: FiltresProduits = {}) => queryOptions({
    ...DIRECT, queryKey: ['boutique', 'produits', filtres], queryFn: ({ signal }) => boutique.produits(filtres, signal), placeholderData: keepPreviousData,
  }),
  produit: (slug: string) => queryOptions({ ...DIRECT, queryKey: ['boutique', 'produit', slug], queryFn: ({ signal }) => boutique.produit(slug, signal) }),
  categories: () => queryOptions({ ...DIRECT, queryKey: ['boutique', 'categories'], queryFn: ({ signal }) => boutique.categories(signal) }),
  reglages: () => queryOptions({ ...DIRECT, queryKey: ['boutique', 'reglages'], queryFn: ({ signal }) => boutique.reglages(signal) }),
  aDeux: () => queryOptions({ ...DIRECT, queryKey: ['boutique', 'a-deux'], queryFn: ({ signal }) => boutique.aDeux(signal) }),
  videos: () => queryOptions({ ...DIRECT, queryKey: ['boutique', 'videos'], queryFn: ({ signal }) => boutique.videos(signal) }),
  avis: () => queryOptions({ ...DIRECT, queryKey: ['boutique', 'avis'], queryFn: ({ signal }) => boutique.avis(signal) }),
};
