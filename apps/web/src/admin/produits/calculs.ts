import { type AvecPrix, pourcentage, prixActif, type ProduitAdmin, promoActive } from '@gnagnista/shared';
import { sansAccent } from '../outils';

/** La même promo, avec de vraies dates : ce que lisent les calculs de packages/shared. */
export const avecDates = (p: Pick<ProduitAdmin, 'prix' | 'prixPromo' | 'promoDebut' | 'promoFin'>): AvecPrix => ({
  prix: p.prix, prixPromo: p.prixPromo,
  promoDebut: p.promoDebut ? new Date(p.promoDebut) : null, promoFin: p.promoFin ? new Date(p.promoFin) : null,
});
export const prixDe = (p: ProduitAdmin): number => prixActif(avecDates(p));
export const reductionDe = (p: ProduitAdmin): number => pourcentage(avecDates(p));
export const enPromo = (p: ProduitAdmin): boolean => p.statut === 'EN_LIGNE' && promoActive(avecDates(p));

export const couverture = (p: ProduitAdmin): string | null => p.medias.find((m) => m.type === 'PHOTO')?.url ?? null;
export const stockTotal = (p: ProduitAdmin): number => p.variantes.reduce((s, v) => s + v.stock, 0);
/** Plus aucune pièce, dans aucune taille : la boutique l'affiche « Sold out ». */
export const estFini = (p: ProduitAdmin): boolean => p.statut === 'EN_LIGNE' && stockTotal(p) === 0;

export const horsCorbeille = (l: ProduitAdmin[]): ProduitAdmin[] => l.filter((p) => p.statut !== 'ARCHIVE');
export const corbeille = (l: ProduitAdmin[]): ProduitAdmin[] => l.filter((p) => p.statut === 'ARCHIVE')
  .sort((a, b) => (b.archiveLe ?? '').localeCompare(a.archiveLe ?? ''));

export const chercher = (l: ProduitAdmin[], mots: string, nomCategorie: (id: string) => string): ProduitAdmin[] => {
  const cherches = sansAccent(mots).split(/\s+/).filter(Boolean);
  return l.filter((p) => {
    const texte = sansAccent(`${p.nom} ${nomCategorie(p.categorieId)}`);
    return cherches.every((m) => texte.includes(m));
  });
};

const plusieursCouleurs = (p: ProduitAdmin) => new Set(p.variantes.map((v) => v.couleur)).size > 1;
/** « M », ou « M, rouge » si l'article a plusieurs couleurs. */
export const nomTaille = (p: ProduitAdmin, v: ProduitAdmin['variantes'][number]): string => (v.couleur && plusieursCouleurs(p) ? `${v.taille}, ${v.couleur}` : v.taille);

export const taillesBasses = (p: ProduitAdmin, seuil: number) => p.variantes.filter((v) => v.stock <= seuil);
/** Articles en ligne à recommander, le plus urgent d'abord. */
export const stockBas = (l: ProduitAdmin[], seuil: number): ProduitAdmin[] => l
  .filter((p) => p.statut === 'EN_LIGNE' && taillesBasses(p, seuil).length > 0)
  .sort((a, b) => Math.min(...a.variantes.map((v) => v.stock)) - Math.min(...b.variantes.map((v) => v.stock)));
