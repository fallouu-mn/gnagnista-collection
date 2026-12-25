import { type CommandeAdmin, reference, type Statut } from '@gnagnista/shared';
import type { Contexte } from '../contexte';
import { introuvable } from '../erreurs';
import type { Prisma } from '../generated/prisma/client';
import { adresseMedia } from '../medias';
import { sansAccent } from '../texte';
import { passerStatut } from './stock';

/** Les plus récentes. La recherche, elle, porte sur toutes les commandes. */
const MAX = 500;

const AVEC = {
  lignes: {
    orderBy: { id: 'asc' },
    include: { variante: { select: { produit: { select: { medias: { where: { type: 'PHOTO' }, orderBy: { ordre: 'asc' }, take: 1 } } } } } },
  },
} satisfies Prisma.OrderInclude;

/** Nom, taille et prix viennent de la commande elle-même : elle reste lisible quand l'article n'existe plus. */
const versAdmin = ({ config }: Contexte, c: Prisma.OrderGetPayload<{ include: typeof AVEC }>): CommandeAdmin => ({
  id: c.id, reference: reference(c.numero), prenom: c.prenom, telephone: c.telephone, mode: c.mode, quartier: c.quartier, paiement: c.paiement, statut: c.statut, envoiConfirme: c.envoiConfirmeLe !== null, total: c.total,
  creeLe: c.creeLe.toISOString(),
  lignes: c.lignes.map(({ id, varianteId, nom, taille, couleur, promo, prixUnitaire, quantite, variante }) => {
    const photo = variante?.produit.medias[0];
    return { id, varianteId, nom, taille, couleur, promo, prixUnitaire, quantite, photo: photo ? adresseMedia(config, photo.cloudinaryId) : null };
  }),
});

export async function listerCommandes(ctx: Contexte, { statut, q }: { statut?: Statut; q?: string }): Promise<CommandeAdmin[]> {
  const where: Prisma.OrderWhereInput = { statut: statut ?? { not: 'PAIEMENT_ATTENDU' } };
  if (q) {
    const mot = sansAccent(q);
    const toutes = await ctx.base.order.findMany({ where, select: { id: true, numero: true, prenom: true }, orderBy: { numero: 'desc' } });
    where.id = { in: toutes.filter((c) => sansAccent(`${reference(c.numero)} ${c.prenom}`).includes(mot)).slice(0, MAX).map((c) => c.id) };
  }
  return (await ctx.base.order.findMany({ where, include: AVEC, orderBy: { numero: 'desc' }, take: MAX })).map((c) => versAdmin(ctx, c));
}

export async function lireCommande(ctx: Contexte, id: string): Promise<CommandeAdmin> {
  const c = await ctx.base.order.findUnique({ where: { id }, include: AVEC });
  if (!c) throw introuvable('Cette commande n’existe pas.');
  return versAdmin(ctx, c);
}

export async function changerStatut(ctx: Contexte, id: string, statut: Statut): Promise<CommandeAdmin> {
  await ctx.base.$transaction((tx) => passerStatut(tx, id, statut, ctx.maintenant()));
  return lireCommande(ctx, id);
}
