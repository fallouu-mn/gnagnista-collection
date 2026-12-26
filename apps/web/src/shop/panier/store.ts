import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Des identifiants et une quantité : tout le reste est relu au serveur. */
export interface LignePanier {
  slug: string;
  varianteId: string;
  quantite: number;
  /** Le prix que la cliente a vu en dernier. Il sert seulement à lui dire qu'il a changé, jamais à calculer. Absent d'un ancien panier. */
  prixVu?: number;
}

/** Les limites de NouvelleCommandeSchema. */
export const MAX_QUANTITE = 20;
export const MAX_LIGNES = 30;

const ligneValable = (l: unknown): l is LignePanier => {
  const x = l as Partial<LignePanier> | null;
  return typeof x?.slug === 'string' && typeof x.varianteId === 'string' && Number.isInteger(x.quantite) && x.quantite! >= 1 && x.quantite! <= MAX_QUANTITE
    && (x.prixVu === undefined || Number.isInteger(x.prixVu));
};

/** Une mémoire abîmée ou d'une ancienne version ne casse jamais le panier. */
export const relire = (garde: unknown): { lignes: LignePanier[] } => {
  const lignes = (garde as { lignes?: unknown } | null)?.lignes;
  return { lignes: Array.isArray(lignes) ? lignes.filter(ligneValable).slice(0, MAX_LIGNES) : [] };
};

export const usePanier = create<{ lignes: LignePanier[] }>()(persist(() => ({ lignes: [] as LignePanier[] }), { name: 'gc-panier', version: 1, merge: relire }));

const changer = (f: (lignes: LignePanier[]) => LignePanier[]) => { usePanier.setState(({ lignes }) => ({ lignes: f(lignes) })); };

export const nombreArticles = (lignes: LignePanier[]) => lignes.reduce((n, l) => n + l.quantite, 0);

/** Ajoute une pièce sans dépasser le stock. Rend la nouvelle quantité, ou null si rien n'a pu être ajouté. */
export function ajouter(slug: string, varianteId: string, stock: number, prixVu?: number): number | null {
  const { lignes } = usePanier.getState();
  const deja = lignes.find((l) => l.varianteId === varianteId)?.quantite ?? 0;
  if (deja >= Math.min(stock, MAX_QUANTITE) || (deja === 0 && lignes.length >= MAX_LIGNES)) return null;
  if (deja) changer((ls) => ls.map((l) => (l.varianteId === varianteId ? { ...l, quantite: deja + 1, prixVu } : l)));
  else changer((ls) => [{ slug, varianteId, quantite: 1, prixVu }, ...ls]);
  return deja + 1;
}

export const changerQuantite = (varianteId: string, quantite: number): void => changer((ls) => ls.map((l) => (l.varianteId === varianteId ? { ...l, quantite } : l)));

/** La cliente a vu ces prix et ces quantités, et continue avec. */
export const accepter = (vues: { varianteId: string; quantite: number; prixUnitaire: number }[]): void => changer((ls) => ls.map((l) => {
  const v = vues.find((x) => x.varianteId === l.varianteId);
  return v ? { ...l, prixVu: v.prixUnitaire, quantite: v.quantite || l.quantite } : l;
}));

/** Rend de quoi remettre la ligne exactement où elle était. */
export function retirer(varianteId: string): () => void {
  const { lignes } = usePanier.getState();
  const place = lignes.findIndex((l) => l.varianteId === varianteId);
  const ligne = lignes[place];
  changer((ls) => ls.filter((l) => l.varianteId !== varianteId));
  return () => { if (ligne) changer((ls) => (ls.some((l) => l.varianteId === varianteId) ? ls : [...ls.slice(0, place), ligne, ...ls.slice(place)])); };
}

/** Après une commande : enlève ce qui est commandé, garde ce qui a été ajouté depuis. */
export const retirerCommandees = (commandees: { varianteId: string; quantite: number }[]): void => changer((ls) => ls.flatMap((l) => {
  const reste = l.quantite - (commandees.find((c) => c.varianteId === l.varianteId)?.quantite ?? 0);
  return reste > 0 ? [{ ...l, quantite: reste }] : [];
}));

/** Le tiroir est-il ouvert ? Rien à garder sur l'appareil. */
export const useTiroir = create<{ ouvert: boolean }>(() => ({ ouvert: false }));
export const ouvrirPanier = (): void => useTiroir.setState({ ouvert: true });
export const fermerPanier = (): void => useTiroir.setState({ ouvert: false });

/** L'icône du panier devient une coche, le temps de confirmer l'ajout. */
export const useSac = create<{ coche: boolean }>(() => ({ coche: false }));

/** Deux onglets ouverts : le panier est le même dans les deux. */
export function suivreAutresOnglets(): () => void {
  const relireOnglet = (e: StorageEvent) => { if (e.key === 'gc-panier') void usePanier.persist.rehydrate(); };
  addEventListener('storage', relireOnglet);
  return () => removeEventListener('storage', relireOnglet);
}
