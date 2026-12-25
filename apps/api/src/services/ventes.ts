/** Les ventes hors du site : une pièce vendue de la main à la main, au marché ou dans une discussion. */
import { prixActif, promoActive, type VenteNotee } from '@gnagnista/shared';
import type { Contexte } from '../contexte';
import { ErreurApi, introuvable } from '../erreurs';
import { suivreStock } from './alertes';
import { bloquerVariantes } from './stock';

/** « Vendu » : une pièce en moins, et une vente au prix du moment. Les deux ensemble, ou rien. */
export async function noterVente({ base, maintenant }: Contexte, varianteId: string): Promise<VenteNotee> {
  return base.$transaction(async (tx) => {
    const avant = (await bloquerVariantes(tx, [varianteId])).get(varianteId);
    if (avant === undefined) throw introuvable('Cette taille n’existe plus.');
    const { count } = await tx.variant.updateMany({ where: { id: varianteId, stock: { gte: 1 } }, data: { stock: { decrement: 1 } } });
    if (count === 0) throw new ErreurApi(409, 'STOCK_INSUFFISANT', 'Il n’y a plus de pièce dans cette taille.');
    const { taille, couleur, produit } = await tx.variant.findUniqueOrThrow({ where: { id: varianteId }, include: { produit: true } });
    const quand = maintenant();
    const vente = await tx.directSale.create({
      data: { varianteId, produitId: produit.id, nom: produit.nom, taille, couleur, promo: promoActive(produit, quand), prixUnitaire: prixActif(produit, quand), creeLe: quand },
    });
    await suivreStock(tx, [{ varianteId, avant, apres: avant - 1 }], quand);
    return { venteId: vente.id, prixUnitaire: vente.prixUnitaire, stock: avant - 1 };
  });
}

/** Efface la vente et rend la pièce, une seule fois : un deuxième appel attend le premier, puis ne trouve plus rien. */
export async function annulerVente({ base, maintenant }: Contexte, id: string): Promise<void> {
  await base.$transaction(async (tx) => {
    const deja = introuvable('Cette vente est déjà annulée.');
    const vente = await tx.directSale.findUnique({ where: { id } });
    if (!vente) throw deja;
    const { varianteId } = vente;
    // La taille d'abord, comme partout ailleurs : deux gestes ne peuvent pas s'attendre l'un l'autre.
    const avant = varianteId ? (await bloquerVariantes(tx, [varianteId])).get(varianteId) : undefined;
    if ((await tx.directSale.deleteMany({ where: { id } })).count === 0) throw deja;
    // Une taille effacée entre-temps n'a plus de stock à remplir.
    if (!varianteId || avant === undefined) return;
    await tx.variant.update({ where: { id: varianteId }, data: { stock: { increment: 1 } } });
    await suivreStock(tx, [{ varianteId, avant, apres: avant + 1 }], maintenant());
  });
}
