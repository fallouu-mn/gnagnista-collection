import { z } from 'zod';

export const ACTIONS = [
  'PAGE', 'RECHERCHE', 'FILTRE', 'PRODUIT_VU', 'PANIER_AJOUT', 'PANIER_RETRAIT', 'ME_PREVENIR', 'PAIEMENT_OUVERT', 'WHATSAPP_OUVERT',
] as const;
export type ActionVisite = (typeof ACTIONS)[number];

/** Corps de POST /api/events. */
export const EvenementsSchema = z.object({
  visiteuse: z.string().min(8).max(64),
  provenance: z.string().trim().max(40).optional(),
  evenements: z.array(z.object({
    action: z.enum(ACTIONS),
    produitId: z.string().max(64).optional(),
    detail: z.string().trim().max(120).optional(),
    date: z.iso.datetime(),
  })).min(1).max(50),
});
export type EnvoiEvenements = z.infer<typeof EvenementsSchema>;
