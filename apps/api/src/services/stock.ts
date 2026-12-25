import { detailTaille, PASSAGES, type Statut } from '@gnagnista/shared';
import type { Tx } from '../base';
import { ErreurApi, introuvable } from '../erreurs';
import { Prisma } from '../generated/prisma/client';
import { suivreStock } from './alertes';

interface Ligne { id: string; varianteId: string | null; nom: string; taille: string; quantite: number; retire: number }
export interface Manque { nom: string; taille: string; nombre: number }

/** Le temps d'un « Annuler » : une annulation défaite tout de suite ne change pas la date de la vente. */
const REPENTIR = 5 * 60_000;

export const pieces = (n: number) => `${n} pièce${n > 1 ? 's' : ''}`;

/** Bloque ces tailles jusqu'à la fin de la transaction, toujours dans le même ordre : deux commandes ne peuvent pas s'attendre l'une l'autre. */
export async function bloquerVariantes(tx: Tx, ids: string[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const lues = await tx.$queryRaw<{ id: string; stock: number }[]>`
    SELECT "id", "stock" FROM "product_variants" WHERE "id" IN (${Prisma.join(ids)}) ORDER BY "id" FOR UPDATE`;
  return new Map(lues.map((v) => [v.id, v.stock]));
}

/** `tolerant` : la cliente a déjà payé, on réserve ce qui reste sans refuser. */
async function retirer(tx: Tx, lignes: Ligne[], tolerant: boolean, maintenant: Date): Promise<Manque[]> {
  const depart = await bloquerVariantes(tx, lignes.flatMap((l) => l.varianteId ?? []));
  const reste = new Map(depart);
  const manques: Manque[] = [];
  for (const l of lignes) {
    const dispo = (l.varianteId && reste.get(l.varianteId)) || 0;
    if (dispo < l.quantite && !tolerant) {
      throw new ErreurApi(409, 'STOCK_INSUFFISANT', l.varianteId
        ? `Il reste ${pieces(dispo)} de ${l.nom} en ${detailTaille(l.taille)}. Ajustez le stock avant de confirmer.`
        : `${l.nom}, ${detailTaille(l.taille)}, n’existe plus dans vos articles. Cette commande ne peut pas être confirmée.`);
    }
    const pris = Math.min(dispo, l.quantite);
    if (pris < l.quantite) manques.push({ nom: l.nom, taille: l.taille, nombre: l.quantite - pris });
    if (pris > 0) {
      const { count } = await tx.variant.updateMany({ where: { id: l.varianteId!, stock: { gte: pris } }, data: { stock: { decrement: pris } } });
      if (count !== 1) throw new Error('Le stock a changé malgré le verrou.');
      reste.set(l.varianteId!, dispo - pris);
    }
    await tx.orderItem.update({ where: { id: l.id }, data: { retire: pris } });
  }
  await suivreStock(tx, [...reste].map(([varianteId, apres]) => ({ varianteId, avant: depart.get(varianteId)!, apres })), maintenant);
  return manques;
}

/** Rend exactement ce qui avait été retiré, pas la quantité commandée. */
async function rendre(tx: Tx, lignes: Ligne[], maintenant: Date): Promise<void> {
  const depart = await bloquerVariantes(tx, lignes.flatMap((l) => l.varianteId ?? []));
  const reste = new Map(depart);
  for (const l of lignes) {
    // Une taille effacée entre-temps n'a plus de stock à remplir.
    if (l.retire > 0 && l.varianteId && reste.has(l.varianteId)) {
      await tx.variant.update({ where: { id: l.varianteId }, data: { stock: { increment: l.retire } } });
      reste.set(l.varianteId, reste.get(l.varianteId)! + l.retire);
    }
    await tx.orderItem.update({ where: { id: l.id }, data: { retire: 0 } });
  }
  await suivreStock(tx, [...reste].map(([varianteId, apres]) => ({ varianteId, avant: depart.get(varianteId)!, apres })), maintenant);
}

/**
 * Seul endroit qui change le statut d'une commande. À appeler dans une transaction : le stock et le statut changent ensemble, ou pas du tout.
 * `dejaFait` : le passage a eu lieu avant cet appel, rien n'a bougé.
 */
export async function passerStatut(
  tx: Tx, id: string, vers: Statut, maintenant: Date, { siDeja = false, refus = 'Ce changement n’est pas possible.' } = {},
): Promise<{ dejaFait: boolean; manques: Manque[] }> {
  // Un deuxième appel attend ici la fin du premier, puis voit le nouveau statut.
  const [commande] = await tx.$queryRaw<{ statut: Statut; effacee: boolean; modifieLe: Date; confirmeeLe: Date | null }[]>`
    SELECT "statut"::text AS "statut", "prenom" IS NULL AS "effacee", "modifie_le" AS "modifieLe", "confirmee_le" AS "confirmeeLe" FROM "orders" WHERE "id" = ${id} FOR UPDATE`;
  if (!commande) throw introuvable('Cette commande n’existe pas.');
  if (siDeja && commande.statut === vers) return { dejaFait: true, manques: [] };
  const effet = PASSAGES[commande.statut][vers];
  if (commande.effacee) throw new ErreurApi(409, 'PASSAGE_REFUSE', 'Les informations de cette cliente sont effacées : la commande reste fermée.');
  if (effet === undefined) throw new ErreurApi(409, 'PASSAGE_REFUSE', refus);

  const lignes = effet === 0 ? [] : await tx.orderItem.findMany({ where: { commandeId: id }, orderBy: { id: 'asc' } });
  const manques = effet === -1 ? await retirer(tx, lignes, vers === 'A_VERIFIER', maintenant) : [];
  if (effet === 1) await rendre(tx, lignes, maintenant);
  const ancienne = maintenant.getTime() - commande.modifieLe.getTime() < REPENTIR ? commande.confirmeeLe : null;
  const confirmeeLe = vers === 'CONFIRMEE' ? ancienne ?? maintenant : vers === 'NOUVELLE' ? ancienne : undefined;
  await tx.order.update({ where: { id }, data: { statut: vers, confirmeeLe, modifieLe: maintenant } });
  return { dejaFait: false, manques };
}
