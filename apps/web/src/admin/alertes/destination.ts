import type { Alerte } from '@gnagnista/shared';

/** Où mène une alerte : la commande, la promo à prolonger, ou le stock de l'article. */
export function destination(a: Alerte): string {
  if (a.commandeId) return `/admin/commandes/${a.commandeId}`;
  if (a.type === 'VIDEOS_TRES_VUES') return '/admin/videos';
  if (!a.produitId) return '/admin/alertes';
  return a.type === 'PROMO_BIENTOT_FINIE' ? `/admin/promos/regler?produits=${a.produitId}` : `/admin/produits/${a.produitId}`;
}
