import { detailTaille, erreurFin, finDeJournee, type ModifProduit, type NouveauProduit, prixReduit, type ProduitAdmin, type Promo } from '@gnagnista/shared';
import { dejaPris, type Tx } from '../base';
import type { Contexte } from '../contexte';
import { jourDe } from '../dates';
import { champInvalide, ErreurApi, introuvable } from '../erreurs';
import type { Prisma } from '../generated/prisma/client';
import { adresseMedia, identifiantMedia } from '../medias';
import { slugLibre } from '../texte';
import { oublierStock, suivreStock } from './alertes';
import { bloquerVariantes, pieces } from './stock';

const PHOTOS_MAX = 8;
const DISPARU = 'Cet article n’existe plus.';
const PROMO_TROP_CHERE = 'Le prix promo doit être plus bas que le prix normal.';

const AVEC = {
  medias: { orderBy: { ordre: 'asc' } }, variantes: { orderBy: { ordre: 'asc' } }, lies: { orderBy: { ordre: 'asc' } },
} satisfies Prisma.ProductInclude;
type ProduitLu = Prisma.ProductGetPayload<{ include: typeof AVEC }>;

function versAdmin({ config }: Contexte, p: ProduitLu): ProduitAdmin {
  return {
    id: p.id, nom: p.nom, slug: p.slug, description: p.description, matiere: p.matiere, categorieId: p.categorieId,
    prix: p.prix, prixPromo: p.prixPromo, promoDebut: p.promoDebut?.toISOString() ?? null, promoFin: p.promoFin?.toISOString() ?? null,
    statut: p.statut, archiveLe: p.archiveLe?.toISOString() ?? null, misEnAvant: p.misEnAvant, publieLe: p.publieLe?.toISOString() ?? null,
    medias: p.medias.map((m) => ({ id: m.id, type: m.type, cloudinaryId: m.cloudinaryId, url: adresseMedia(config, m.cloudinaryId, m.type === 'VIDEO' ? 'video' : 'image'), alt: m.alt })),
    variantes: p.variantes.map(({ id, taille, couleur, codeCouleur, stock }) => ({ id, taille, couleur, codeCouleur, stock })),
    lies: p.lies.map((l) => l.cibleId),
  };
}

export async function listerProduits(ctx: Contexte): Promise<ProduitAdmin[]> {
  return (await ctx.base.product.findMany({ include: AVEC, orderBy: [{ creeLe: 'desc' }, { id: 'desc' }] })).map((p) => versAdmin(ctx, p));
}

async function lire(tx: Tx, id: string): Promise<ProduitLu> {
  const p = await tx.product.findUnique({ where: { id }, include: AVEC });
  if (!p) throw introuvable(DISPARU);
  return p;
}
export const lireProduitAdmin = async (ctx: Contexte, id: string) => versAdmin(ctx, await lire(ctx.base, id));

/**
 * Lit l'article en le bloquant jusqu'à la fin de la transaction : deux modifications ne se mélangent pas.
 * « NO KEY » laisse passer une vente ou une alerte qui pointe vers cet article : sinon, chacune attendrait l'autre pour toujours.
 */
async function bloquer(tx: Tx, id: string): Promise<ProduitLu> {
  await tx.$queryRaw`SELECT 1 FROM "products" WHERE "id" = ${id} FOR NO KEY UPDATE`;
  return lire(tx, id);
}

function verifierPublication(p: Pick<ProduitLu, 'medias' | 'variantes'>): void {
  if (!p.medias.some((m) => m.type === 'PHOTO')) throw champInvalide('medias', 'Ajoutez au moins une photo avant de publier.');
  if (p.variantes.length === 0) throw champInvalide('variantes', 'Ajoutez au moins une taille avant de publier.');
}

async function remplacerMedias({ config }: Contexte, tx: Tx, p: ProduitLu, medias: NonNullable<ModifProduit['medias']>): Promise<void> {
  if (medias.filter((m) => m.type === 'PHOTO').length > PHOTOS_MAX) throw champInvalide('medias', `Gardez ${PHOTOS_MAX} photos au plus.`);
  const anciens = [...p.medias];
  await tx.productMedia.deleteMany({ where: { produitId: p.id } });
  await tx.productMedia.createMany({
    data: medias.map((m, ordre) => {
      const cloudinaryId = identifiantMedia(config, m.cloudinaryId);
      // Une photo gardée garde aussi son identifiant.
      const i = anciens.findIndex((a) => a.cloudinaryId === cloudinaryId);
      const id = i < 0 ? undefined : anciens.splice(i, 1)[0]!.id;
      return { id, produitId: p.id, type: m.type, cloudinaryId, alt: m.alt, ordre };
    }),
  });
}

/** Met les tailles au goût du formulaire, sans changer l'identifiant de celles qui restent : paniers et commandes y tiennent. */
async function remplacerVariantes(tx: Tx, p: ProduitLu, voulues: NonNullable<ModifProduit['variantes']>) {
  const cle = (v: { taille: string; couleur: string }) => `${v.taille}\n${v.couleur}`;
  const cles = voulues.map(cle);
  const double = voulues.find((v, i) => cles.indexOf(cle(v)) !== i);
  if (double) throw champInvalide('variantes', `La ${detailTaille(double.taille)} est écrite deux fois.`);

  const stocks = await bloquerVariantes(tx, p.variantes.map((v) => v.id));
  const gardees = new Set(voulues.map((v) => v.id));
  if (gardees.size !== voulues.filter((v) => v.id).length + Number(gardees.has(undefined))) throw champInvalide('variantes', 'Une taille est envoyée deux fois. Rechargez la fiche.');
  const cibles = voulues.map((v, ordre) => {
    const ancienne = p.variantes.find((a) => a.id === v.id);
    if (v.id !== undefined && !ancienne) throw champInvalide('variantes', `La ${detailTaille(v.taille)} n’existe plus. Rechargez la fiche.`);
    // Un stock total ne remplace jamais celui d'une taille qui existe déjà.
    if (v.id === undefined && p.variantes.some((a) => !gardees.has(a.id) && cle(a) === cle(v))) {
      throw champInvalide('variantes', `La ${detailTaille(v.taille)} existe déjà. Rechargez la fiche pour changer son stock.`);
    }
    return { ...v, ordre, ancienne };
  });
  const retirees = p.variantes.filter((a) => !gardees.has(a.id)).map((a) => a.id);
  await oublierStock(tx, retirees);
  await tx.variant.deleteMany({ where: { id: { in: retirees } } });
  // Échanger M et L passe par un nom provisoire, car chaque taille est unique.
  for (const { ancienne: a, ...c } of cibles) if (a && cle(a) !== cle(c)) await tx.variant.update({ where: { id: a.id }, data: { taille: `~${a.id}` } });

  const changements: Parameters<typeof suivreStock>[1] = [];
  for (const c of cibles) {
    const { taille, couleur, codeCouleur, ordre } = c;
    const data = { taille, couleur, codeCouleur, ordre };
    if (c.id === undefined) {
      await tx.variant.create({ data: { ...data, stock: c.stock, produitId: p.id } });
      continue;
    }
    const avant = stocks.get(c.id) ?? 0;
    // L'écart s'ajoute au stock du moment, en une seule opération qui refuse de passer sous zéro.
    const { count } = await tx.variant.updateMany({ where: { id: c.id, stock: { gte: Math.max(0, -c.changement) } }, data: { ...data, stock: { increment: c.changement } } });
    if (count === 0) throw new ErreurApi(409, 'STOCK_INSUFFISANT', `Il reste ${pieces(avant)} en ${detailTaille(taille)}. Rechargez la fiche.`);
    changements.push({ varianteId: c.id, avant, apres: avant + c.changement });
  }
  return changements;
}

/** Ces gestes se font hors de la fiche, ou ne touchent pas au prix : ils ne demandent rien à une ancienne promo. */
const GESTES = ['statut', 'variantes', 'categorieId'];

/**
 * Le prix promo après ce changement, avec un dernier jour valable.
 * Une promo déjà finie s'efface quand la fiche change : corriger un nom ne la fait pas revenir, et ne demande pas de date.
 */
function promoVoulue(p: ProduitLu, m: ModifProduit, prix: number, maintenant: Date): number | null {
  const corrigee = Object.entries(m).some(([cle, v]) => v !== undefined && !GESTES.includes(cle));
  const finie = p.promoFin !== null && p.promoFin < maintenant;
  if (corrigee && finie && m.prixPromo === undefined && m.promoFin === undefined) return null;
  const prixPromo = m.prixPromo === undefined ? p.prixPromo : m.prixPromo;
  if (prixPromo === null) return null;
  if (prixPromo >= prix) throw champInvalide('prixPromo', PROMO_TROP_CHERE);
  const erreur = corrigee && erreurFin(m.promoFin === undefined ? p.promoFin && jourDe(p.promoFin) : m.promoFin, jourDe(maintenant));
  if (erreur) throw champInvalide('promoFin', erreur);
  return prixPromo;
}

async function appliquer(ctx: Contexte, tx: Tx, p: ProduitLu, m: ModifProduit): Promise<ProduitLu> {
  const { medias, variantes, lies, promoFin, statut, categorieId, ...simples } = m;
  if (categorieId && !(await tx.category.findUnique({ where: { id: categorieId } }))) throw champInvalide('categorieId', 'Cette catégorie n’existe plus. Choisissez-en une autre.');
  const maintenant = ctx.maintenant();
  const prixPromo = promoVoulue(p, m, m.prix ?? p.prix, maintenant);

  if (medias) await remplacerMedias(ctx, tx, p, medias);
  const changements = variantes ? await remplacerVariantes(tx, p, variantes) : [];
  if (lies) {
    const presents = await tx.product.findMany({ where: { id: { in: lies, not: p.id } }, select: { id: true } });
    await tx.productLink.deleteMany({ where: { sourceId: p.id } });
    await tx.productLink.createMany({ data: [...new Set(lies)].filter((id) => presents.some((x) => x.id === id)).map((cibleId, ordre) => ({ sourceId: p.id, cibleId, ordre })) });
  }
  const apres = await tx.product.update({
    where: { id: p.id }, include: AVEC,
    data: {
      ...simples, categorieId,
      ...(promoFin !== undefined && { promoFin: promoFin && finDeJournee(promoFin) }),
      // Sans prix promo, il n'y a plus de dates de promo.
      ...(prixPromo === null && { prixPromo: null, promoDebut: null, promoFin: null }),
      ...(statut && { statut, archiveLe: null, ...(statut === 'EN_LIGNE' && { publieLe: p.publieLe ?? maintenant }) }),
    },
  });
  if (apres.statut === 'EN_LIGNE' && (statut || medias || variantes)) verifierPublication(apres);
  await suivreStock(tx, changements, maintenant);
  return apres;
}

/** Deux créations au même instant peuvent viser le même slug : la deuxième recommence. */
export async function sansDoublon<T>(action: () => Promise<T>, essais = 4): Promise<T> {
  for (let n = 1; ; n++) {
    try {
      return await action();
    } catch (erreur) {
      if (n >= essais || !dejaPris(erreur)) throw erreur;
    }
  }
}

const slugProduit = (tx: Tx, nom: string) => slugLibre(nom, 'article', async (slug) => (await tx.product.count({ where: { slug } })) > 0);

export async function creerProduit(ctx: Contexte, { nom, prix, categorieId, ...reste }: NouveauProduit): Promise<ProduitAdmin> {
  const p = await sansDoublon(() => ctx.base.$transaction(async (tx) => {
    if (!(await tx.category.findUnique({ where: { id: categorieId } }))) throw champInvalide('categorieId', 'Cette catégorie n’existe plus. Choisissez-en une autre.');
    const cree = await tx.product.create({ data: { nom, prix, categorieId, slug: await slugProduit(tx, nom), creeLe: ctx.maintenant() }, include: AVEC });
    return appliquer(ctx, tx, cree, reste);
  }));
  return versAdmin(ctx, p);
}

export async function modifierProduit(ctx: Contexte, id: string, m: ModifProduit): Promise<ProduitAdmin> {
  return versAdmin(ctx, await ctx.base.$transaction(async (tx) => appliquer(ctx, tx, await bloquer(tx, id), m)));
}

/** À la corbeille pour 30 jours. Un deuxième appel ne prolonge pas ce délai. */
export async function supprimerProduit({ base, maintenant }: Contexte, id: string): Promise<void> {
  const { count } = await base.product.updateMany({ where: { id, statut: { not: 'ARCHIVE' } }, data: { statut: 'ARCHIVE', archiveLe: maintenant() } });
  if (count === 0) await lire(base, id);
}

export async function restaurerProduit(ctx: Contexte, id: string, statut: NonNullable<ModifProduit['statut']>): Promise<ProduitAdmin> {
  return versAdmin(ctx, await ctx.base.$transaction(async (tx) => {
    const p = await bloquer(tx, id);
    // Déjà sorti de la corbeille : ne pas masquer un article en ligne à cause d'un double toucher.
    return p.statut === 'ARCHIVE' ? appliquer(ctx, tx, p, { statut }) : p;
  }));
}

export async function dupliquerProduit(ctx: Contexte, id: string): Promise<ProduitAdmin> {
  const copie = await sansDoublon(() => ctx.base.$transaction(async (tx) => {
    const p = await lire(tx, id);
    const nom = `${p.nom.slice(0, 72)} (copie)`;
    // Une copie est un nouvel article : elle ne reprend pas une promo finie ou sans date.
    const promo = p.promoFin && p.promoFin >= ctx.maintenant() ? { prixPromo: p.prixPromo, promoDebut: p.promoDebut, promoFin: p.promoFin } : {};
    return tx.product.create({
      include: AVEC,
      data: {
        nom, slug: await slugProduit(tx, nom), description: p.description, matiere: p.matiere, categorieId: p.categorieId, prix: p.prix,
        ...promo, misEnAvant: p.misEnAvant, creeLe: ctx.maintenant(),
        medias: { create: p.medias.map(({ type, cloudinaryId, alt, ordre }) => ({ type, cloudinaryId, alt, ordre })) },
        variantes: { create: p.variantes.map(({ taille, couleur, codeCouleur, ordre }) => ({ taille, couleur, codeCouleur, ordre, stock: 0 })) },
        lies: { create: p.lies.map(({ cibleId, ordre }) => ({ cibleId, ordre })) },
      },
    });
  }));
  return versAdmin(ctx, copie);
}

/** Tous les articles choisis changent, ou aucun. */
export async function mettreEnPromo(ctx: Contexte, promo: Promo): Promise<ProduitAdmin[]> {
  const erreur = erreurFin(promo.fin, jourDe(ctx.maintenant()));
  if (erreur) throw champInvalide('fin', erreur);
  const ids = [...new Set(promo.produits)];
  return ctx.base.$transaction(async (tx) => {
    const lus = await tx.product.findMany({ where: { id: { in: ids } } });
    if (lus.length !== ids.length) throw introuvable('Un des articles choisis n’existe plus. Rechargez la liste.');
    for (const p of lus) {
      const prixPromo = 'prixPromo' in promo ? promo.prixPromo : prixReduit(p.prix, promo.pourcentage);
      if (prixPromo < 1 || prixPromo >= p.prix) {
        throw new ErreurApi(400, 'CHAMPS_INVALIDES', PROMO_TROP_CHERE, { champs: { ['prixPromo' in promo ? 'prixPromo' : 'pourcentage']: `Ne convient pas pour ${p.nom}.` } });
      }
      await tx.product.update({ where: { id: p.id }, data: { prixPromo, promoDebut: null, promoFin: finDeJournee(promo.fin) } });
    }
    const changes = await tx.product.findMany({ where: { id: { in: ids } }, include: AVEC });
    return ids.map((id) => versAdmin(ctx, changes.find((p) => p.id === id)!));
  });
}
