import { type ProduitDetail, total } from '@gnagnista/shared';
import { type QueryClient, useQueries } from '@tanstack/react-query';
import { requetes } from '../../donnees/requetes';
import { ErreurAffichable } from '../../donnees/transport';
import { type LignePanier, MAX_QUANTITE, usePanier } from './store';

/** Une ligne du panier, complétée avec ce que dit le serveur : nom, prix et stock du moment. */
export interface LigneComplete {
  varianteId: string;
  slug: string;
  produitId: string;
  nom: string;
  taille: string;
  /** Vide si l'article n'existe qu'en une couleur. */
  couleur: string;
  photo: string | null;
  prixUnitaire: number;
  /** Le dernier prix que la cliente a vu. */
  prixVu: number;
  stock: number;
  /** Ramenée au stock : 0 si l'article est parti. */
  quantite: number;
  /** Ce que la cliente avait demandé. */
  voulue: number;
}

export function completer(ligne: LignePanier, p: ProduitDetail): LigneComplete | null {
  const v = p.variantes.find((x) => x.id === ligne.varianteId);
  if (!v) return null;
  return {
    varianteId: v.id, slug: p.slug, produitId: p.id, nom: p.nom, taille: v.taille, couleur: new Set(p.variantes.map((x) => x.couleur)).size > 1 ? v.couleur : '',
    photo: p.photos[0]?.url ?? null, prixUnitaire: p.prixActif, prixVu: ligne.prixVu ?? p.prixActif, stock: v.stock, quantite: Math.min(ligne.quantite, v.stock, MAX_QUANTITE), voulue: ligne.quantite,
  };
}

export interface PanierLu {
  /** Dans l'ordre du panier. */
  lignes: LigneComplete[];
  /** Plus en vente : à retirer. */
  disparues: LignePanier[];
  total: number;
  enAttente: boolean;
  erreur: Error | null;
  reessayer: () => void;
}

/** Les prix viennent toujours du serveur, par la fiche de chaque article. */
export function useLignes(): PanierLu {
  const garde = usePanier((s) => s.lignes);
  const slugs = [...new Set(garde.map((l) => l.slug))];
  return useQueries({
    queries: slugs.map((slug) => requetes.produit(slug)),
    combine: (lues) => {
      const lignes: LigneComplete[] = [];
      const disparues: LignePanier[] = [];
      let erreur: Error | null = null;
      for (const ligne of garde) {
        const r = lues[slugs.indexOf(ligne.slug)];
        // Retiré de la vente pendant que le panier était ouvert : l'ancienne fiche est encore là, avec l'erreur.
        const retire = r?.error instanceof ErreurAffichable && r.error.statut === 404;
        const complete = !retire && r?.data && completer(ligne, r.data);
        if (complete) lignes.push(complete);
        else if (retire || r?.data) disparues.push(ligne);
        else erreur ??= r?.error ?? null;
      }
      return { lignes, disparues, total: total(lignes), enAttente: lues.some((r) => r.isPending), erreur, reessayer: () => lues.forEach((r) => { if (r.isError) void r.refetch(); }) };
    },
  });
}

/** Total avec ce qui est déjà chargé. null s'il manque un prix : on n'affiche pas un faux total. */
export function totalConnu(cache: QueryClient): number | null {
  const lignes = usePanier.getState().lignes.map((l) => {
    const p = cache.getQueryData(requetes.produit(l.slug).queryKey);
    return p ? completer(l, p) : null;
  });
  return lignes.every((l) => l !== null) ? total(lignes) : null;
}
