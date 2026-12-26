import { erreurFin, fcfa, jourDakar, type ModifProduit, prixReduit, type ProduitAdmin, type Promo, PromoSchema } from '@gnagnista/shared';
import { entier, jourDe } from '../outils';

export interface SaisiePromo { mode: 'pourcentage' | 'prix'; pourcentage: string; prix: string; fin: string; produits: string[] }
export type ErreursPromo = Partial<Record<'pourcentage' | 'prixPromo' | 'fin' | 'produits', string>>;

const finie = (p: ProduitAdmin, maintenant: Date) => !!p.promoFin && Date.parse(p.promoFin) < maintenant.getTime();

/** Pour prolonger une promo, on repart d'elle. Pour plusieurs articles, d'une page neuve. `prix` : celui d'une promo à remettre. */
export function saisieDepart(produits: ProduitAdmin[], { prix, maintenant = new Date() }: { prix?: string; maintenant?: Date } = {}): SaisiePromo {
  const seul = produits.length === 1 ? produits[0]! : undefined;
  const vide: SaisiePromo = { mode: 'pourcentage', pourcentage: '', prix: '', fin: '', produits: produits.map((p) => p.id) };
  if (seul && prix) return { ...vide, mode: 'prix', prix };
  return seul?.prixPromo ? { ...vide, mode: 'prix', prix: String(seul.prixPromo), fin: seul.promoFin && !finie(seul, maintenant) ? jourDe(seul.promoFin) : '' } : vide;
}

/** La demande à envoyer, ou ce qu'il faut corriger. Le serveur calcule les prix : ici, on vérifie seulement la saisie. */
export function lirePromo(s: SaisiePromo, tous: ProduitAdmin[], aujourdhui = jourDakar()): { promo: Promo } | { erreurs: ErreursPromo } {
  const erreurs: ErreursPromo = {};
  const choisis = tous.filter((p) => s.produits.includes(p.id));
  const reduction = entier(s.pourcentage);
  const prix = entier(s.prix);
  if (choisis.length === 0) erreurs.produits = 'Choisissez au moins un article.';
  const fin = erreurFin(s.fin, aujourdhui);
  if (fin) erreurs.fin = fin;
  if (s.mode === 'pourcentage' && (!reduction || reduction > 90)) erreurs.pourcentage = 'Choisissez une réduction entre 1 et 90 %.';
  if (s.mode === 'prix') {
    const trop = choisis.find((p) => prix && prix >= p.prix);
    if (!prix) erreurs.prixPromo = 'Écrivez le prix promo.';
    else if (trop) erreurs.prixPromo = `Trop élevé : ${trop.nom} coûte ${fcfa(trop.prix)}.`;
  }
  if (Object.keys(erreurs).length) return { erreurs };
  const commun = { produits: choisis.map((p) => p.id), fin: s.fin };
  return { promo: PromoSchema.parse(s.mode === 'prix' ? { ...commun, prixPromo: prix } : { ...commun, pourcentage: reduction }) };
}

/** Le prix que la cliente verra, montré avant d'enregistrer. Rien si la saisie ne convient pas à cet article. */
export function prixApres(s: SaisiePromo, { prix }: Pick<ProduitAdmin, 'prix'>): number | null {
  const reduction = entier(s.pourcentage);
  const apres = s.mode === 'prix' ? entier(s.prix) : reduction && reduction <= 90 ? prixReduit(prix, reduction) : null;
  return apres && apres < prix ? apres : null;
}

/** Pour « Annuler » : la promo d'avant, ou aucune si elle était finie. null : une ancienne promo sans date, que le serveur ne remet plus telle quelle. */
export function promoAvant(p: ProduitAdmin, maintenant = new Date()): ModifProduit | null {
  if (!p.prixPromo || finie(p, maintenant)) return { prixPromo: null, promoFin: null };
  return p.promoFin ? { prixPromo: p.prixPromo, promoFin: jourDe(p.promoFin) } : null;
}
