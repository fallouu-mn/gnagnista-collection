import type { ProduitCarte } from '@gnagnista/shared';

/** La première promo qui finit, et si d'autres finissent plus tard. Rien sans vraie date. */
export function premiereFin(produits: Pick<ProduitCarte, 'promoFin'>[], maintenant: number): { fin: number; seule: boolean } | null {
  const fins = produits.flatMap((p) => (p.promoFin ? [Date.parse(p.promoFin)] : [])).filter((f) => f > maintenant);
  if (!fins.length) return null;
  const fin = Math.min(...fins);
  return { fin, seule: fins.length === produits.length && fins.every((f) => f === fin) };
}

export function reste(fin: number, maintenant: number) {
  const minutes = Math.max(0, Math.floor((fin - maintenant) / 60_000));
  return { jours: Math.floor(minutes / 1440), heures: Math.floor(minutes / 60) % 24, minutes: minutes % 60 };
}
