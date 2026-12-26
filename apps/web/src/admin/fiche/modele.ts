/** La fiche telle que la vendeuse la remplit, et sa traduction vers le contrat. Aucun accès à l'écran ni au réseau. */
import { erreurFin, jourDakar, type ModifProduit, type NouveauProduit, NouveauProduitSchema, type ProduitAdmin } from '@gnagnista/shared';
import { entier, jourDe, sansAccent } from '../outils';

export const ETAPES = ['photos', 'infos', 'tailles'] as const;
export type Etape = (typeof ETAPES)[number];
export const NOM_ETAPE: Record<Etape, string> = { photos: 'Photos', infos: 'Infos', tailles: 'Tailles' };
export const PHOTOS_MAX = 8;
export const STOCK_MAX = 9999;

/** `cloudinaryId` est null tant que la photo n'est pas arrivée. */
export interface PhotoFiche { cle: string; cloudinaryId: string | null; url: string }

/**
 * Une taille de la fiche.
 * `id` : elle existe déjà, et `nombre` est l'écart avec le stock du moment (+2, -1).
 * Sans `id` : elle est nouvelle, et `nombre` est son stock de départ.
 */
export interface TailleFiche { cle: string; id?: string; taille: string; nombre: number; gardee: boolean }
export interface CouleurFiche { cle: string; couleur: string; codeCouleur: string | null; tailles: TailleFiche[] }

export interface Fiche {
  nom: string;
  categorieId: string;
  prix: string;
  prixPromo: string;
  /** Dernier jour de la promo, "2026-12-31", ou vide. */
  promoFin: string;
  description: string;
  matiere: string;
  lies: string[];
  photos: PhotoFiche[];
  couleurs: CouleurFiche[];
}

const nouvelleCle = () => crypto.randomUUID();
export const nouvelleCouleur = (tailles: string[] = []): CouleurFiche => ({
  cle: nouvelleCle(), couleur: '', codeCouleur: null, tailles: tailles.map((taille) => ({ cle: nouvelleCle(), taille, nombre: 1, gardee: true })),
});

export const ficheVide = (categorieId = ''): Fiche => ({
  nom: '', categorieId, prix: '', prixPromo: '', promoFin: '', description: '', matiere: '', lies: [], photos: [], couleurs: [nouvelleCouleur()],
});

/** Une promo finie n'est plus dans la fiche : l'article a retrouvé son prix, et rien ne demande sa date. */
export function depuisProduit(p: ProduitAdmin, maintenant = new Date()): Fiche {
  const finie = !!p.promoFin && Date.parse(p.promoFin) < maintenant.getTime();
  const couleurs: CouleurFiche[] = [];
  for (const v of p.variantes) {
    let c = couleurs.find((x) => x.couleur === v.couleur);
    if (!c) couleurs.push(c = { cle: v.id, couleur: v.couleur, codeCouleur: v.codeCouleur, tailles: [] });
    c.tailles.push({ cle: v.id, id: v.id, taille: v.taille, nombre: 0, gardee: true });
  }
  return {
    nom: p.nom, categorieId: p.categorieId, prix: String(p.prix), prixPromo: p.prixPromo === null || finie ? '' : String(p.prixPromo),
    promoFin: p.promoFin && !finie ? jourDe(p.promoFin) : '', description: p.description, matiere: p.matiere ?? '', lies: p.lies,
    photos: p.medias.filter((m) => m.type === 'PHOTO').map((m) => ({ cle: m.id, cloudinaryId: m.cloudinaryId, url: m.url })),
    couleurs: couleurs.length ? couleurs : [nouvelleCouleur()],
  };
}

// Tailles

const ORDRE = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'TAILLE UNIQUE'];
const rang = (t: string) => { const i = ORDRE.indexOf(t.toUpperCase()); return i >= 0 ? i : /^\d/.test(t) ? 100 + parseFloat(t) : 1000; };
export const PROPOSEES = ['S', 'M', 'L', 'XL', 'Taille unique'];

export const gardees = (c: CouleurFiche): TailleFiche[] => c.tailles.filter((t) => t.gardee);
export const memeTaille = (a: string, b: string): boolean => sansAccent(a) === sansAccent(b);

/** Ajoute la taille, ou la retire. Une taille enregistrée puis remise garde son `id` : paniers et commandes y tiennent. */
export function basculerTaille(c: CouleurFiche, taille: string): CouleurFiche {
  const deja = c.tailles.find((t) => memeTaille(t.taille, taille));
  if (!deja) {
    const tailles = [...c.tailles, { cle: nouvelleCle(), taille: taille.trim(), nombre: 1, gardee: true }];
    return { ...c, tailles: tailles.sort((a, b) => rang(a.taille) - rang(b.taille)) };
  }
  return deja.id
    ? { ...c, tailles: c.tailles.map((t) => (t === deja ? { ...t, gardee: !t.gardee } : t)) }
    : { ...c, tailles: c.tailles.filter((t) => t !== deja) };
}

/** Stock connu de chaque taille enregistrée, relu en direct. */
export type Stocks = ReadonlyMap<string, number>;
export const stocksDe = (p: ProduitAdmin | null | undefined): Stocks => new Map(p?.variantes.map((v) => [v.id, v.stock]));

/** Ce que la vendeuse lit : le stock du moment plus son écart. */
export const stockAffiche = (t: TailleFiche, stocks: Stocks): number => Math.max(0, (t.id ? (stocks.get(t.id) ?? 0) : 0) + t.nombre);

/** Elle écrit un total ; la fiche retient l'écart. */
export function avecStock(t: TailleFiche, voulu: number, stocks: Stocks): TailleFiche {
  const borne = Math.min(STOCK_MAX, Math.max(0, voulu));
  return { ...t, nombre: t.id ? borne - (stocks.get(t.id) ?? 0) : borne };
}

// Vers le contrat

const nomPhoto = (nom: string, i: number) => (i ? `${nom}, photo ${i + 1}` : nom);
const mediasDe = (f: Fiche) => f.photos.flatMap((p, i) => (p.cloudinaryId ? [{ type: 'PHOTO' as const, cloudinaryId: p.cloudinaryId, alt: nomPhoto(f.nom.trim(), i) }] : []));

function variantesDe(f: Fiche, stocks: Stocks): NonNullable<ModifProduit['variantes']> {
  return f.couleurs.flatMap((c) => gardees(c).map((t) => {
    const commun = { taille: t.taille, couleur: c.couleur.trim(), codeCouleur: c.couleur.trim() ? c.codeCouleur : null };
    if (!t.id) return { ...commun, stock: t.nombre };
    // Une vente a pu passer entre-temps : on ne retire pas plus de pièces qu'il n'en reste.
    return { ...commun, id: t.id, changement: Math.max(t.nombre, -(stocks.get(t.id) ?? 0)) };
  }));
}

const simples = (f: Fiche) => ({
  nom: f.nom.trim(), categorieId: f.categorieId, prix: entier(f.prix) ?? 0, prixPromo: entier(f.prixPromo),
  promoFin: entier(f.prixPromo) ? f.promoFin || null : null, description: f.description.trim(), matiere: f.matiere.trim() || null, lies: f.lies,
});

export const versNouveau = (f: Fiche): NouveauProduit => ({
  ...simples(f), medias: mediasDe(f), variantes: variantesDe(f, new Map()).flatMap((v) => (v.id === undefined ? [v] : [])), statut: 'EN_LIGNE',
});

const pareil = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Seulement ce qui a changé depuis l'ouverture : une promo ou une vente faite ailleurs entre-temps n'est pas écrasée. */
export function versModif(f: Fiche, p: ProduitAdmin, stocks: Stocks = stocksDe(p)): ModifProduit {
  const depart = depuisProduit(p);
  const avant: Record<string, unknown> = simples(depart);
  const m: ModifProduit = Object.fromEntries(Object.entries(simples(f)).filter(([cle, v]) => !pareil(v, avant[cle])));
  if (!pareil(f.photos.map((x) => x.cloudinaryId), depart.photos.map((x) => x.cloudinaryId))) {
    m.medias = [...mediasDe(f), ...p.medias.filter((x) => x.type === 'VIDEO').map(({ type, cloudinaryId, alt }) => ({ type, cloudinaryId, alt }))];
  }
  const variantes = variantesDe(f, stocks);
  if (!pareil(variantes, variantesDe(depart, stocks))) m.variantes = variantes;
  return m;
}

/**
 * La réponse s'est perdue : l'envoi est-il quand même arrivé ? Renvoyer « +2 » une deuxième fois fausserait le stock.
 * `avant` est l'article juste avant l'envoi, `apres` celui qu'on vient de relire.
 */
export function modifArrivee(m: ModifProduit, avant: ProduitAdmin, apres: ProduitAdmin): boolean {
  const stockAvant = stocksDe(avant);
  const stockApres = stocksDe(apres);
  const tailles = (m.variantes ?? []).every((v) => (v.id === undefined
    ? apres.variantes.some((a) => a.taille === v.taille && a.couleur === v.couleur)
    : stockApres.get(v.id) === (stockAvant.get(v.id) ?? 0) + v.changement));
  const textes = (['nom', 'prix', 'prixPromo', 'description', 'matiere', 'categorieId'] as const).every((c) => m[c] === undefined || m[c] === apres[c]);
  const fin = m.promoFin === undefined || m.promoFin === (apres.promoFin && jourDe(apres.promoFin));
  return tailles && textes && fin;
}
/** Même question pour une création : la première photo n'appartient qu'à cet article. */
export const creationArrivee = (n: NouveauProduit, liste: ProduitAdmin[]): ProduitAdmin | undefined => liste.find((p) => p.nom === n.nom && p.medias[0]?.cloudinaryId === n.medias?.[0]?.cloudinaryId);

// Erreurs

export type Erreurs = Partial<Record<'photos' | 'nom' | 'categorieId' | 'prix' | 'prixPromo' | 'promoFin' | 'tailles', string>>;

/** `complet` : l'article est ou sera en ligne. Un brouillon peut attendre ses photos et ses tailles. */
export function erreursDe(f: Fiche, etape: Etape, { complet = true, aujourdhui = jourDakar() }: { complet?: boolean; aujourdhui?: string } = {}): Erreurs {
  if (etape === 'photos') return complet && f.photos.length === 0 ? { photos: 'Ajoutez au moins une photo.' } : {};
  if (etape === 'infos') {
    const lu = NouveauProduitSchema.safeParse(simples(f));
    const erreurs: Erreurs = lu.success ? {} : Object.fromEntries(lu.error.issues.map((i) => [String(i.path[0]), i.message]).reverse());
    const fin = entier(f.prixPromo) ? erreurFin(f.promoFin, aujourdhui) : null;
    if (fin) erreurs.promoFin = fin;
    return erreurs;
  }
  const noms = f.couleurs.filter((c) => gardees(c).length).map((c) => sansAccent(c.couleur));
  if (complet && noms.length === 0) return { tailles: 'Choisissez au moins une taille.' };
  if (noms.length > 1 && noms.includes('')) return { tailles: 'Écrivez le nom de chaque couleur.' };
  if (new Set(noms).size < noms.length) return { tailles: 'Deux couleurs portent le même nom.' };
  return {};
}
