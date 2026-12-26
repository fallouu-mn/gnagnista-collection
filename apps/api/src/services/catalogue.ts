import {
  type ADeux, type Avis, type Categorie, type LigneGuide, montrerADeux, type PageProduits, pourcentage, prixActif, type ProduitCarte, type ProduitDetail, type Tri, TRIS,
} from '@gnagnista/shared';
import { z } from 'zod';
import type { Contexte } from '../contexte';
import { introuvable } from '../erreurs';
import type { Prisma } from '../generated/prisma/client';
import { adresseMedia } from '../medias';
import { sansAccent } from '../texte';
import { lireReglages } from './reglages';

const PAR_PAGE = 24;

const AVEC = {
  categorie: true,
  medias: { orderBy: { ordre: 'asc' } },
  variantes: { orderBy: { ordre: 'asc' } },
} satisfies Prisma.ProductInclude;
type ProduitLu = Prisma.ProductGetPayload<{ include: typeof AVEC }>;

/** Les plus récents d'abord. */
const lireEnLigne = ({ base }: Contexte, where: Prisma.ProductWhereInput = {}) => base.product.findMany({
  where: { ...where, statut: 'EN_LIGNE' }, include: AVEC, orderBy: [{ publieLe: { sort: 'desc', nulls: 'last' } }, { id: 'asc' }],
});

/** Les filtres vivent dans l'adresse de la page, donc dans des liens partagés : un filtre illisible est ignoré, il ne casse pas la page. */
const mot = z.string().trim().min(1).max(100).optional().catch(undefined);
const montant = z.coerce.number().int().min(0).optional().catch(undefined);
export const FiltresSchema = z.object({
  q: mot, categorie: mot, taille: mot, couleur: mot, prixMin: montant, prixMax: montant,
  promo: z.string().optional().catch(undefined).transform((v) => v === '1'),
  tri: z.enum(TRIS).catch('promos'),
  page: z.coerce.number().int().min(1).catch(1),
});
export type Filtres = z.infer<typeof FiltresSchema>;

function versCarte({ config, version }: Contexte, p: ProduitLu, seuil: number, maintenant: Date): ProduitCarte {
  const reduction = pourcentage(p, maintenant);
  // Le prix changera seul à ces dates : les pages ouvertes le sauront.
  if (p.prixPromo !== null) { version.jusqua(p.promoDebut); version.jusqua(p.promoFin); }
  return {
    id: p.id, nom: p.nom, slug: p.slug, categorie: { nom: p.categorie.nom, slug: p.categorie.slug },
    prix: p.prix, prixActif: prixActif(p, maintenant), pourcentage: reduction,
    promoFin: reduction && p.promoFin ? p.promoFin.toISOString() : null,
    photos: photos({ config }, p).slice(0, 2),
    stockTotal: p.variantes.reduce((somme, v) => somme + v.stock, 0), seuil,
  };
}

const photos = ({ config }: Pick<Contexte, 'config'>, p: ProduitLu) =>
  p.medias.filter((m) => m.type === 'PHOTO').map((m) => ({ url: adresseMedia(config, m.cloudinaryId), alt: m.alt || p.nom }));

const TRI: Record<Tri, (a: ProduitCarte, b: ProduitCarte) => number> = {
  promos: (a, b) => Number(b.pourcentage > 0) - Number(a.pourcentage > 0),
  nouveautes: () => 0,
  prix: (a, b) => a.prixActif - b.prixActif,
  '-prix': (a, b) => b.prixActif - a.prixActif,
};

/** Sans aucune pièce, un article reste visible, mais après tous les autres. */
const finiEnDernier = (a: ProduitCarte, b: ProduitCarte) => Number(a.stockTotal <= 0) - Number(b.stockTotal <= 0);

/**
 * Filtre et trie en mémoire : le prix du jour se calcule seulement dans packages/shared, jamais en SQL,
 * et une boutique de quelques centaines d'articles tient largement en mémoire.
 */
export async function chercherProduits(ctx: Contexte, f: Filtres): Promise<PageProduits> {
  const [produits, { seuilStock }] = await Promise.all([lireEnLigne(ctx), lireReglages(ctx.base)]);
  const maintenant = ctx.maintenant();
  const mots = sansAccent(f.q ?? '').split(/\s+/).filter(Boolean);
  const pareil = (a: string, b: string | undefined) => b === undefined || sansAccent(a) === sansAccent(b);

  const trouves = produits.filter((p) => {
    if (f.categorie && p.categorie.slug !== f.categorie) return false;
    // La même variante doit avoir la taille et la couleur ; une taille demandée doit être en stock.
    if ((f.taille || f.couleur) && !p.variantes.some((v) => pareil(v.taille, f.taille) && pareil(v.couleur, f.couleur) && (!f.taille || v.stock > 0))) return false;
    if (mots.length === 0) return true;
    const texte = sansAccent([p.nom, p.categorie.nom, p.description, p.matiere, ...p.variantes.map((v) => v.couleur)].join(' '));
    return mots.every((m) => texte.includes(m));
  }).map((p) => versCarte(ctx, p, seuilStock, maintenant)).filter((c) =>
    (f.prixMin === undefined || c.prixActif >= f.prixMin) && (f.prixMax === undefined || c.prixActif <= f.prixMax) && (!f.promo || c.pourcentage > 0));

  // Le tri garde l'ordre de départ en cas d'égalité : du plus récent au plus ancien.
  trouves.sort((a, b) => finiEnDernier(a, b) || TRI[f.tri](a, b));
  const pages = Math.max(1, Math.ceil(trouves.length / PAR_PAGE));
  const page = Math.min(f.page, pages);
  return { produits: trouves.slice((page - 1) * PAR_PAGE, page * PAR_PAGE), total: trouves.length, page, pages };
}

export async function lireProduit(ctx: Contexte, slug: string): Promise<ProduitDetail> {
  const { base } = ctx;
  const p = await base.product.findFirst({ where: { slug, statut: 'EN_LIGNE' }, include: { ...AVEC, lies: { orderBy: { ordre: 'asc' } } } });
  if (!p) throw introuvable('Cet article n’est plus en vente.');
  const [tenue, autres, { seuilStock }] = await Promise.all([
    lireEnLigne(ctx, { id: { in: p.lies.map((l) => l.cibleId) } }),
    base.product.findMany({ where: { statut: 'EN_LIGNE', id: { not: p.id } }, select: { id: true, categorieId: true, variantes: { where: { stock: { gt: 0 } }, select: { id: true }, take: 1 } }, orderBy: [{ publieLe: { sort: 'desc', nulls: 'last' } }, { id: 'asc' }] }),
    lireReglages(base),
  ]);
  const idsProches = autres.sort((a, b) => b.variantes.length - a.variantes.length || Number(b.categorieId === p.categorieId) - Number(a.categorieId === p.categorieId)).slice(0, 4).map((x) => x.id);
  const proches = await lireEnLigne(ctx, { id: { in: idsProches } });

  const maintenant = ctx.maintenant();
  const carte = (x: ProduitLu) => versCarte(ctx, x, seuilStock, maintenant);
  const dansLOrdre = (ids: string[], lus: ProduitLu[]) => ids.flatMap((id) => lus.filter((x) => x.id === id)).map(carte);
  return {
    ...carte(p), photos: photos(ctx, p), description: p.description, matiere: p.matiere,
    variantes: p.variantes.map(({ id, taille, couleur, codeCouleur, stock }) => ({ id, taille, couleur, codeCouleur, stock })),
    guideTailles: p.categorie.guideTailles as LigneGuide[] | null,
    tenue: dansLOrdre(p.lies.map((l) => l.cibleId), tenue).sort(finiEnDernier),
    proches: dansLOrdre(idsProches, proches),
  };
}

/** Les cartes de ces articles, seulement ceux qui sont en ligne, avec le prix du moment. */
export async function cartesDe(ctx: Contexte, ids: string[]): Promise<Map<string, ProduitCarte>> {
  if (!ids.length) return new Map();
  const [produits, { seuilStock }] = await Promise.all([lireEnLigne(ctx, { id: { in: ids } }), lireReglages(ctx.base)]);
  const maintenant = ctx.maintenant();
  return new Map(produits.map((p) => [p.id, versCarte(ctx, p, seuilStock, maintenant)]));
}

/** « À porter à deux » : lu à chaque fois, un duo disparaît et revient donc tout seul avec le stock. */
export async function lireADeux(ctx: Contexte): Promise<ADeux> {
  const { accueil: { aDeux }, seuilStock } = await lireReglages(ctx.base);
  const produits = await lireEnLigne(ctx, { id: { in: aDeux.duos.flatMap((d) => d.produits) } });
  const maintenant = ctx.maintenant();
  const duos = aDeux.duos.map((d) => ({ ...d, photo: d.photo && adresseMedia(ctx.config, d.photo) }));
  return montrerADeux({ ...aDeux, duos }, produits.map((p) => versCarte(ctx, p, seuilStock, maintenant)));
}

export async function lireCategories({ base, config }: Contexte): Promise<Categorie[]> {
  const categories = await base.category.findMany({
    where: { visible: true }, orderBy: [{ ordre: 'asc' }, { nom: 'asc' }],
    include: { _count: { select: { produits: { where: { statut: 'EN_LIGNE' } } } } },
  });
  // L'image choisie par la vendeuse, ou rien : jamais la photo d'un article.
  return categories.map((c) => ({ id: c.id, nom: c.nom, slug: c.slug, image: c.imageId ? adresseMedia(config, c.imageId) : null, nombre: c._count.produits }));
}

export const lireAvis = ({ base }: Contexte): Promise<Avis[]> => base.testimonial.findMany({
  where: { publie: true, accord: true }, orderBy: [{ ordre: 'asc' }, { creeLe: 'desc' }], select: { id: true, nom: true, message: true },
});
