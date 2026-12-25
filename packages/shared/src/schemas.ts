import { z } from 'zod';
import { MOYENS } from './paiement';
import { lireTelephone } from './telephone';

export const LigneSchema = z.object({
  varianteId: z.string().min(1),
  quantite: z.int().min(1).max(20),
});

/** Obligatoire, mis au format international : « +221771234567 ». */
export const TelephoneSchema = z.string('Écrivez votre numéro de téléphone.').max(40, 'Ce numéro est trop long.').transform((saisie, ctx) => {
  const lu = lireTelephone(saisie);
  if ('numero' in lu) return lu.numero;
  ctx.addIssue({ code: 'custom', message: lu.erreur });
  return z.NEVER;
});

const base = {
  lignes: z.array(LigneSchema).min(1, 'Votre panier est vide.').max(30),
  prenom: z.string().trim().min(1, 'Écrivez votre prénom.').max(60),
  telephone: TelephoneSchema,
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

/** Une commande terminée : les informations de la cliente ne servent plus à la suivre, et peuvent être effacées. */
export const STATUTS_TERMINES: readonly Statut[] = ['LIVREE', 'ANNULEE'];

/** Passages permis, et leur effet sur le stock : -1 retire, +1 rend, 0 ne change rien. */
export const PASSAGES: Record<Statut, Partial<Record<Statut, -1 | 0 | 1>>> = {
  NOUVELLE: { CONFIRMEE: -1, ANNULEE: 0 },
  PAIEMENT_ATTENDU: { A_VERIFIER: -1, ANNULEE: 0 },
  A_VERIFIER: { CONFIRMEE: 0, ANNULEE: 1 },
  CONFIRMEE: { LIVREE: 0, ANNULEE: 1 },
  LIVREE: {},
  ANNULEE: { NOUVELLE: 0 },
};
