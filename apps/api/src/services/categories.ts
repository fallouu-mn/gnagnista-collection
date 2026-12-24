import type { CategorieAdmin, LigneGuide, ModifCategorie } from '@gnagnista/shared';
import { json, type Tx } from '../base';
import type { Contexte } from '../contexte';
import { champInvalide, ErreurApi, introuvable } from '../erreurs';
import { Prisma } from '../generated/prisma/client';
import { adresseMedia, identifiantMedia } from '../medias';
import { sansAccent, slugLibre } from '../texte';
import { sansDoublon } from './produits';

const DISPARUE = 'Cette catégorie n’existe plus.';
const AVEC = { _count: { select: { produits: { where: { statut: { not: 'ARCHIVE' } } } } } } satisfies Prisma.CategoryInclude;
type CategorieLue = Prisma.CategoryGetPayload<{ include: typeof AVEC }>;

const versAdmin = ({ config }: Contexte, c: CategorieLue): CategorieAdmin => ({
  id: c.id, nom: c.nom, slug: c.slug, image: c.imageId && adresseMedia(config, c.imageId), visible: c.visible,
  guideTailles: c.guideTailles as LigneGuide[] | null, nombre: c._count.produits,
});

export async function listerCategories(ctx: Contexte): Promise<CategorieAdmin[]> {
  return (await ctx.base.category.findMany({ include: AVEC, orderBy: [{ ordre: 'asc' }, { nom: 'asc' }] })).map((c) => versAdmin(ctx, c));
}

async function verifierNom(tx: Tx, nom: string, sauf?: string): Promise<void> {
  const noms = await tx.category.findMany({ where: { id: { not: sauf } }, select: { nom: true } });
  if (noms.some((c) => sansAccent(c.nom) === sansAccent(nom))) throw champInvalide('nom', 'Cette catégorie existe déjà.');
}

export async function creerCategorie(ctx: Contexte, nom: string): Promise<CategorieAdmin> {
  return versAdmin(ctx, await sansDoublon(() => ctx.base.$transaction(async (tx) => {
    await verifierNom(tx, nom);
    const slug = await slugLibre(nom, 'categorie', async (s) => (await tx.category.count({ where: { slug: s } })) > 0);
    const { _max } = await tx.category.aggregate({ _max: { ordre: true } });
    return tx.category.create({ data: { nom, slug, ordre: (_max.ordre ?? -1) + 1 }, include: AVEC });
  })));
}

/** Le slug ne change jamais : les liens déjà partagés continuent de marcher. */
export async function modifierCategorie(ctx: Contexte, id: string, { guideTailles, imageId, ...m }: ModifCategorie): Promise<CategorieAdmin> {
  return versAdmin(ctx, await sansDoublon(() => ctx.base.$transaction(async (tx) => {
    if (!(await tx.category.findUnique({ where: { id } }))) throw introuvable(DISPARUE);
    if (m.nom !== undefined) await verifierNom(tx, m.nom, id);
    return tx.category.update({
      where: { id }, include: AVEC,
      data: {
        ...m, imageId: imageId && identifiantMedia(ctx.config, imageId),
        ...(guideTailles !== undefined && { guideTailles: guideTailles ? json(guideTailles) : Prisma.DbNull }),
      },
    });
  })));
}

export async function supprimerCategorie({ base }: Contexte, id: string, vers: string | undefined): Promise<void> {
  await base.$transaction(async (tx) => {
    // Toutes bloquées : deux suppressions en même temps ne peuvent pas vider la liste.
    const ids = (await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "categories" ORDER BY "id" FOR UPDATE`).map((c) => c.id);
    if (!ids.includes(id)) throw introuvable(DISPARUE);
    if (ids.length === 1) throw new ErreurApi(409, 'DERNIERE_CATEGORIE', 'Gardez au moins une catégorie.');
    if (vers !== undefined) {
      if (vers === id || !ids.includes(vers)) throw champInvalide('vers', 'Choisissez une autre catégorie.');
      await tx.product.updateMany({ where: { categorieId: id }, data: { categorieId: vers } });
    } else {
      // Les articles à la corbeille comptent aussi : ils peuvent revenir.
      const nombre = await tx.product.count({ where: { categorieId: id } });
      const corbeille = await tx.product.count({ where: { categorieId: id, statut: 'ARCHIVE' } });
      if (nombre > 0) {
        const message = nombre === corbeille ? 'Des articles de la corbeille sont encore dans cette catégorie. Choisissez où les ranger.' : 'Choisissez où ranger les articles de cette catégorie.';
        throw new ErreurApi(409, 'CATEGORIE_PLEINE', message, { suite: { nombre } });
      }
    }
    await tx.category.delete({ where: { id } });
  });
}

/** Une catégorie absente de la liste passe à la fin, dans son ordre actuel. */
export async function ordonnerCategories({ base }: Contexte, ids: string[]): Promise<void> {
  await base.$transaction(async (tx) => {
    const actuelles = (await tx.category.findMany({ orderBy: [{ ordre: 'asc' }, { nom: 'asc' }], select: { id: true } })).map((c) => c.id);
    const voulues = [...new Set([...ids.filter((id) => actuelles.includes(id)), ...actuelles])];
    for (const [ordre, id] of voulues.entries()) await tx.category.update({ where: { id }, data: { ordre } });
  });
}
