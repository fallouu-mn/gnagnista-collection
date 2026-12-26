import { fcfa, type ProduitCarte } from '@gnagnista/shared';
import { classes } from '../../ui';

export function Prix({ produit: p, className }: { produit: Pick<ProduitCarte, 'prix' | 'prixActif'>; className?: string }) {
  return (
    <span className={classes('flex flex-wrap items-baseline gap-x-2 text-lg font-bold whitespace-nowrap tabular-nums', className)}>
      {fcfa(p.prixActif)}
      {p.prixActif < p.prix && <s className="text-[15px] font-normal text-doux"><span className="sr-only">au lieu de </span>{fcfa(p.prix)}</s>}
    </span>
  );
}

/** Le dernier jour, écrit avec le prix. Une promo finit à minuit, heure de Dakar. */
export function FinPromo({ produit: p }: { produit: Pick<ProduitCarte, 'pourcentage' | 'promoFin'> }) {
  if (!p.pourcentage || !p.promoFin) return null;
  return <span className="text-note text-doux">Jusqu’au {new Date(p.promoFin).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' })}</span>;
}

export const reduction = (pourcentage: number) => `−${pourcentage} %`;

export const SOLD_OUT = 'Sold out';
/** Plus aucune pièce, dans aucune taille. L'article reste visible, et redevient achetable dès que la vendeuse remet du stock. */
export const estFini = (p: Pick<ProduitCarte, 'stockTotal'>) => p.stockTotal <= 0;

/** Ce que dit la pastille : la promo d'abord, sinon le vrai stock. Rien s'il n'y a rien à dire, ou si « Sold out » le dit déjà. */
export function messagePastille(p: Pick<ProduitCarte, 'pourcentage' | 'stockTotal' | 'seuil'>): string | null {
  if (estFini(p)) return null;
  if (p.pourcentage > 0) return reduction(p.pourcentage);
  return messageStock(p.stockTotal, p.seuil);
}

/** « Dernière pièce » ou « Plus que 2 », sous le seuil choisi par la vendeuse. */
export function messageStock(stock: number, seuil: number): string | null {
  if (stock <= 0) return null;
  if (stock === 1) return 'Dernière pièce';
  return stock <= seuil ? `Plus que ${stock}` : null;
}
