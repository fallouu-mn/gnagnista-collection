import { fcfa, type ModifProduit, prixReduit, type ProduitAdmin, type Promo, PromoSchema } from '@gnagnista/shared';
import { entier, jourDe } from '../outils';

export interface SaisiePromo { mode: 'pourcentage' | 'prix'; pourcentage: string; prix: string; fin: string; produits: string[] }
export type ErreursPromo = Partial<Record<'pourcentage' | 'prixPromo' | 'fin' | 'produits', string>>;

/** Pour prolonger une promo, on repart d'elle. Pour plusieurs articles, d'une page neuve. */
export function saisieDepart(produits: ProduitAdmin[]): SaisiePromo {
  const seul = produits.length === 1 ? produits[0]! : undefined;
  const vide: SaisiePromo = { mode: 'pourcentage', pourcentage: '', prix: '', fin: '', produits: produits.map((p) => p.id) };
  return seul?.prixPromo ? { ...vide, mode: 'prix', prix: String(seul.prixPromo), fin: seul.promoFin ? jourDe(seul.promoFin) : '' } : vide;
}

/** La demande à envoyer, ou ce qu'il faut corriger. Le serveur calcule les prix : ici, on vérifie seulement la saisie. */
export function lirePromo(s: SaisiePromo, tous: ProduitAdmin[], aujourdhui = jourDe(new Date())): { promo: Promo } | { erreurs: ErreursPromo } {
  const erreurs: ErreursPromo = {};
  const choisis = tous.filter((p) => s.produits.includes(p.id));
  const reduction = entier(s.pourcentage);
  const prix = entier(s.prix);
  if (choisis.length === 0) erreurs.produits = 'Choisissez au moins un article.';
  if (s.fin && s.fin < aujourdhui) erreurs.fin = 'Choisissez une date à venir.';
  if (s.mode === 'pourcentage' && (!reduction || reduction > 90)) erreurs.pourcentage = 'Choisissez une réduction entre 1 et 90 %.';
  if (s.mode === 'prix') {
    const trop = choisis.find((p) => prix && prix >= p.prix);
    if (!prix) erreurs.prixPromo = 'Écrivez le prix promo.';
    else if (trop) erreurs.prixPromo = `Trop élevé : ${trop.nom} coûte ${fcfa(trop.prix)}.`;
  }
  if (Object.keys(erreurs).length) return { erreurs };
  const commun = { produits: choisis.map((p) => p.id), fin: s.fin || null };
  return { promo: PromoSchema.parse(s.mode === 'prix' ? { ...commun, prixPromo: prix } : { ...commun, pourcentage: reduction }) };
}

/** Le prix que la cliente verra, montré avant d'enregistrer. Rien si la saisie ne convient pas à cet article. */
export function prixApres(s: SaisiePromo, { prix }: Pick<ProduitAdmin, 'prix'>): number | null {
  const reduction = entier(s.pourcentage);
  const apres = s.mode === 'prix' ? entier(s.prix) : reduction && reduction <= 90 ? prixReduit(prix, reduction) : null;
  return apres && apres < prix ? apres : null;
}

/** Pour « Annuler » : la promo d'avant, ou aucune. */
export const promoAvant = (p: ProduitAdmin): ModifProduit => ({ prixPromo: p.prixPromo, promoFin: p.prixPromo && p.promoFin ? jourDe(p.promoFin) : null });
