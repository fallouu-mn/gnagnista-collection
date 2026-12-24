import { z } from 'zod';
import { MOYENS } from './paiement';

export const LigneSchema = z.object({
  varianteId: z.string().min(1),
  quantite: z.int().min(1).max(20),
});

const base = {
  lignes: z.array(LigneSchema).min(1, 'Votre panier est vide.').max(30),
  prenom: z.string().trim().min(1, 'Écrivez votre prénom.').max(60),
  /** null : la cliente règle plus tard avec la vendeuse. */
  paiement: z.enum(MOYENS).nullable(),
  /** Total vu par la cliente. Sert à la prévenir s'il a changé, jamais à calculer. */
  totalVu: z.int().nonnegative(),
};

export const NouvelleCommandeSchema = z.discriminatedUnion('mode', [
  z.object({ ...base, mode: z.literal('LIVRAISON'), quartier: z.string().trim().min(1, 'Écrivez votre quartier, ou votre ville.').max(80) }),
  z.object({ ...base, mode: z.literal('RETRAIT') }),
]);
export type NouvelleCommande = z.infer<typeof NouvelleCommandeSchema>;

export const STATUTS = ['NOUVELLE', 'PAIEMENT_ATTENDU', 'A_VERIFIER', 'CONFIRMEE', 'LIVREE', 'ANNULEE'] as const;
export type Statut = (typeof STATUTS)[number];

/** Passages permis, et leur effet sur le stock : -1 retire, +1 rend, 0 ne change rien. */
export const PASSAGES: Record<Statut, Partial<Record<Statut, -1 | 0 | 1>>> = {
  NOUVELLE: { CONFIRMEE: -1, ANNULEE: 0 },
  PAIEMENT_ATTENDU: { A_VERIFIER: -1, ANNULEE: 0 },
  A_VERIFIER: { CONFIRMEE: 0, ANNULEE: 1 },
  CONFIRMEE: { LIVREE: 0, ANNULEE: 1 },
  LIVREE: {},
  ANNULEE: { NOUVELLE: 0 },
};
