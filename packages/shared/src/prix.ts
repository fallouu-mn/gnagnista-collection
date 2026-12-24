/** Prix en FCFA, toujours des nombres entiers. */
export interface AvecPrix {
  prix: number;
  prixPromo?: number | null;
  promoDebut?: Date | null;
  /** Dernier instant de la promo. Voir finDeJournee(). */
  promoFin?: Date | null;
}

export function promoActive(p: AvecPrix, maintenant = new Date()): boolean {
  if (p.prixPromo == null || p.prixPromo <= 0 || p.prixPromo >= p.prix) return false;
  if (p.promoDebut && maintenant < p.promoDebut) return false;
  if (p.promoFin && maintenant > p.promoFin) return false;
  return true;
}

export function prixActif(p: AvecPrix, maintenant = new Date()): number {
  return promoActive(p, maintenant) ? (p.prixPromo as number) : p.prix;
}

/** Réduction affichée : 25 000 vers 20 000 donne 20. */
export function pourcentage(p: AvecPrix, maintenant = new Date()): number {
  return promoActive(p, maintenant) ? Math.round(100 - ((p.prixPromo as number) / p.prix) * 100) : 0;
}

/** Prix promo pour une réduction en %, arrondi au franc. Le serveur l'enregistre, l'admin le montre avant : même calcul, même arrondi. */
export function prixReduit(prix: number, reduction: number): number {
  return Math.round((prix * (100 - reduction)) / 100);
}

/** "2026-12-31" devient le 31 à 23:59:59.999, heure de Dakar (UTC+0). */
export function finDeJournee(jour: string): Date {
  return new Date(`${jour}T23:59:59.999Z`);
}

export function total(lignes: { prixUnitaire: number; quantite: number }[]): number {
  return lignes.reduce((somme, l) => somme + l.prixUnitaire * l.quantite, 0);
}

/** 15000 devient "15 000 FCFA", avec des espaces ordinaires pour WhatsApp. */
export function fcfa(montant: number): string {
  return `${nombre(montant)} FCFA`;
}

export function nombre(montant: number): string {
  return String(Math.round(montant)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function reference(numero: number): string {
  return `GNA-${String(numero).padStart(4, '0')}`;
}
