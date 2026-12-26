import { type Alerte, detailTaille, type LectureAlertes, type TypeAlerte } from '@gnagnista/shared';
import type { Tx } from '../base';
import type { Contexte } from '../contexte';
import { lireReglages } from './reglages';

/** L'alerte des vidéos a sa propre table, `site_alerts`. */
export type AlerteBoutique = Exclude<TypeAlerte, 'VIDEOS_TRES_VUES'>;
interface NouvelleAlerte { type: AlerteBoutique; cle: string; message: string; commandeId?: string; produitId?: string; creeLe: Date }

/** `cle` est unique : la même alerte ne se crée pas deux fois. */
export async function creerAlertes(tx: Tx, alertes: NouvelleAlerte[]): Promise<void> {
  if (alertes.length) await tx.notification.createMany({ data: alertes, skipDuplicates: true });
}

const cleStock = (varianteId: string) => `stock:${varianteId}:`;

/**
 * Après un changement de stock : retire les alertes qui ne sont plus vraies,
 * puis prévient si le stock vient de descendre au seuil ou en dessous.
 */
export async function suivreStock(tx: Tx, changements: { varianteId: string; avant: number; apres: number }[], maintenant: Date): Promise<void> {
  const utiles = changements.filter((c) => c.avant !== c.apres);
  if (utiles.length === 0) return;
  await tx.notification.deleteMany({ where: { OR: utiles.map((c) => ({ cle: { startsWith: cleStock(c.varianteId) } })) } });

  const { seuilStock } = await lireReglages(tx);
  const bas = utiles.filter((c) => c.apres < c.avant && (c.apres === 0 || c.apres <= seuilStock));
  const variantes = await tx.variant.findMany({
    where: { id: { in: bas.map((c) => c.varianteId) }, produit: { statut: 'EN_LIGNE' } },
    include: { produit: { select: { id: true, nom: true, variantes: { select: { couleur: true } } } } },
  });
  await creerAlertes(tx, variantes.map(({ id, taille, couleur, produit }) => {
    const { apres } = bas.find((c) => c.varianteId === id)!;
    // La couleur aide seulement si l'article en a plusieurs.
    const precision = couleur && new Set(produit.variantes.map((v) => v.couleur)).size > 1 ? `, ${couleur}` : '';
    return {
      type: apres ? 'STOCK_BAS' : 'EPUISE', cle: `${cleStock(id)}${apres}`, produitId: produit.id, creeLe: maintenant,
      message: `${apres > 1 ? `Plus que ${apres}` : apres ? 'Dernière pièce' : 'Épuisé'} : ${produit.nom}, ${detailTaille(taille)}${precision}`,
    };
  }));
}

/** Ces tailles n'existent plus : leurs alertes non plus. */
export async function oublierStock(tx: Tx, varianteIds: string[]): Promise<void> {
  if (varianteIds.length) await tx.notification.deleteMany({ where: { OR: varianteIds.map((id) => ({ cle: { startsWith: cleStock(id) } })) } });
}

const MAX = 100;
/** Devant l'identifiant d'une alerte de `site_alerts`. */
const DU_SITE = 'site:';

export async function listerAlertes({ base }: Pick<Contexte, 'base'>): Promise<Alerte[]> {
  const [alertes, duSite] = await Promise.all([
    base.notification.findMany({ orderBy: [{ creeLe: 'desc' }, { id: 'desc' }], take: MAX, omit: { cle: true } }),
    base.siteAlert.findMany({ orderBy: { creeLe: 'desc' }, take: MAX }),
  ]);
  return [...alertes, ...duSite.map(({ cle, ...a }) => ({ ...a, id: DU_SITE + cle, type: 'VIDEOS_TRES_VUES' as const, commandeId: null, produitId: null }))]
    .sort((a, b) => b.creeLe.getTime() - a.creeLe.getTime()).slice(0, MAX).map((a) => ({ ...a, creeLe: a.creeLe.toISOString() }));
}

export async function lireAlertes({ base }: Pick<Contexte, 'base'>, l: LectureAlertes): Promise<void> {
  await base.notification.updateMany({ where: { lue: false, ...('ids' in l && { id: { in: l.ids } }) }, data: { lue: true } });
  await base.siteAlert.updateMany({ where: { lue: false, ...('ids' in l && { cle: { in: l.ids.filter((id) => id.startsWith(DU_SITE)).map((id) => id.slice(DU_SITE.length)) } }) }, data: { lue: true } });
}
