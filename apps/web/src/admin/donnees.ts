/** Requêtes et actions de l'admin. Même clé, même cache partout. */
import type { PeriodeVentes, Statut } from '@gnagnista/shared';
import { type QueryClient, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { admin, type FiltresVisiteuses } from '../donnees/admin';
import { ErreurAffichable } from '../donnees/transport';
import { toast } from '../ui';

/** Sans réseau, une demande échoue tout de suite avec un message, au lieu d'attendre en silence. */
const direct = { networkMode: 'always', staleTime: 5_000 } as const;

export const requetes = {
  moi: () => queryOptions({
    ...direct, queryKey: ['admin', 'moi'], staleTime: Infinity,
    queryFn: async () => {
      try {
        return await admin.moi();
      } catch (e) {
        if (e instanceof ErreurAffichable && e.statut === 401) return null;
        throw e;
      }
    },
  }),
  produits: () => queryOptions({ ...direct, queryKey: ['admin', 'produits'], queryFn: () => admin.produits() }),
  categories: () => queryOptions({ ...direct, queryKey: ['admin', 'categories'], queryFn: () => admin.categories() }),
  commandes: (filtres: { statut?: Statut; q?: string } = {}) => queryOptions({ ...direct, queryKey: ['admin', 'commandes', filtres], queryFn: () => admin.commandes(filtres) }),
  commande: (id: string) => queryOptions({ ...direct, queryKey: ['admin', 'commandes', 'une', id], queryFn: () => admin.commande(id) }),
  ventes: (periode: PeriodeVentes) => queryOptions({ ...direct, queryKey: ['admin', 'ventes', periode], queryFn: () => admin.ventes(periode) }),
  reglages: () => queryOptions({ ...direct, queryKey: ['admin', 'reglages'], queryFn: () => admin.reglages() }),
  avis: () => queryOptions({ ...direct, queryKey: ['admin', 'avis'], queryFn: () => admin.avis() }),
  // Tant qu'une vidéo se prépare, la liste se relit : elle passe seule à « En ligne ».
  videos: () => queryOptions({ ...direct, queryKey: ['admin', 'videos'], queryFn: () => admin.videos(), refetchInterval: (q) => (q.state.data?.some((v) => !v.prete) ? 5_000 : false) }),
  alertes: () => queryOptions({ ...direct, queryKey: ['admin', 'alertes'], queryFn: () => admin.alertes(), refetchInterval: 30_000 }),
  statistiques: (jours: 1 | 7 | 30) => queryOptions({ ...direct, queryKey: ['admin', 'statistiques', jours], queryFn: () => admin.statistiques(jours), staleTime: 60_000 }),
  visiteuses: (filtres: FiltresVisiteuses) => queryOptions({ ...direct, queryKey: ['admin', 'visiteuses', filtres], queryFn: () => admin.visiteuses(filtres) }),
  visiteuse: (id: string) => queryOptions({ ...direct, queryKey: ['admin', 'visiteuses', 'une', id], queryFn: () => admin.visiteuse(id) }),
};

export type Domaine = 'produits' | 'categories' | 'commandes' | 'ventes' | 'reglages' | 'avis' | 'videos' | 'alertes' | 'visiteuses';

/** Relit ce qui a pu changer, ici et dans la boutique ouverte sur le même appareil. */
export async function rafraichir(cache: QueryClient, domaines: Domaine[]): Promise<void> {
  void cache.invalidateQueries({ queryKey: ['boutique'] });
  await Promise.all(domaines.map((d) => cache.invalidateQueries({ queryKey: ['admin', d] })));
}

const aUnId = (x: unknown): x is { id: string } => typeof x === 'object' && x !== null && 'id' in x;

/**
 * La réponse du serveur prend tout de suite sa place dans la liste. Sans cela, une fiche rouverte pendant la relecture
 * montre l'ancien prix, et « Annuler » le remettrait. Le premier domaine d'une action est celui de sa réponse.
 */
export function poser(cache: QueryClient, [domaine]: Domaine[], resultat: unknown): void {
  const recus = [resultat].flat().filter(aUnId);
  if (!domaine || !recus.length) return;
  cache.setQueriesData({ queryKey: ['admin', domaine] }, (liste: unknown) => (Array.isArray(liste) ? liste.map((x: unknown) => (aUnId(x) && recus.find((r) => r.id === x.id)) || x) : liste));
}

export const messageErreur = (e: unknown): string => (e instanceof ErreurAffichable ? e.message : 'Un problème est survenu. Réessayez dans un instant.');
export const montrerErreur = (e: unknown): void => toast({ texte: messageErreur(e), erreur: true });

interface OptionsAction<A, T> {
  change: Domaine[];
  succes?: (resultat: T, demande: A) => void;
  /** Par défaut, l'erreur s'affiche dans un toast. */
  echec?: (erreur: unknown, demande: A) => void;
}

/** Une action de la vendeuse : `lancer`, puis relecture de ce qui a changé. */
export function useAction<A = void, T = unknown>(faire: (demande: A) => Promise<T>, { change, succes, echec = montrerErreur }: OptionsAction<A, T>) {
  const cache = useQueryClient();
  const m = useMutation({
    mutationFn: faire,
    networkMode: 'always',
    onSuccess: (resultat, demande) => { poser(cache, change, resultat); succes?.(resultat, demande); },
    onError: (e, demande) => { echec(e, demande); },
    onSettled: () => { void rafraichir(cache, change); },
  });
  return { lancer: m.mutate, enCours: m.isPending };
}

/** Pour « Annuler » dans un toast : l'écran d'origine peut déjà être fermé. */
export function useAnnulation() {
  const cache = useQueryClient();
  return (change: Domaine[], defaire: () => Promise<unknown>) => () => {
    defaire().then((r) => poser(cache, change, r)).catch(montrerErreur).finally(() => { void rafraichir(cache, change); });
  };
}

/**
 * L'article, lu dans la liste : elle contient déjà toutes les fiches. `null` : il n'existe plus.
 * Une liste ancienne peut ignorer un article tout neuf : on attend sa relecture avant de le dire disparu.
 */
export function useProduit(id: string | undefined) {
  const r = useQuery({ ...requetes.produits(), select: (liste) => liste.find((p) => p.id === id) ?? null });
  return { ...r, data: r.data === null && r.isFetching ? undefined : r.data } as typeof r;
}
