import { type FiltresProduits, type Tri, TRIS } from '@gnagnista/shared';

/** Les filtres vivent dans l'adresse : /boutique?categorie=robes&taille=M se partage par un simple lien. */
export type CleFiltre = 'q' | 'categorie' | 'taille' | 'couleur' | 'prixMin' | 'prixMax' | 'tri' | 'page';

export const NOM_TRI: Record<Tri, string> = { promos: 'Promos d’abord', nouveautes: 'Nouveautés', prix: 'Prix croissant', '-prix': 'Prix décroissant' };

/** Pour le journal des visites. */
export const NOM_FILTRE: Record<Exclude<CleFiltre, 'q' | 'page'>, string> = { categorie: 'Catégorie', taille: 'Taille', couleur: 'Couleur', prixMin: 'Prix minimum', prixMax: 'Prix maximum', tri: 'Tri' };

const texte = (v: string | null) => v?.trim() || undefined;
const entier = (v: string | null) => (v && /^\d{1,9}$/.test(v) ? Number(v) : undefined);

/** Une valeur impossible dans l'adresse est ignorée. */
export function lireFiltres(p: URLSearchParams): Omit<FiltresProduits, 'promo' | 'page'> & { pages: number } {
  const tri = p.get('tri');
  return {
    q: texte(p.get('q')), categorie: texte(p.get('categorie')), taille: texte(p.get('taille')), couleur: texte(p.get('couleur')),
    prixMin: entier(p.get('prixMin')), prixMax: entier(p.get('prixMax')),
    tri: TRIS.find((t) => t === tri && t !== 'promos'),
    pages: Math.min(Math.max(1, entier(p.get('page')) ?? 1), 40),
  };
}

export function avecFiltre(p: URLSearchParams, cle: CleFiltre, valeur: string | null): URLSearchParams {
  const suite = new URLSearchParams(p);
  // Un autre filtre donne une autre liste : on repart de la première page.
  suite.delete('page');
  if (valeur) suite.set(cle, valeur);
  else suite.delete(cle);
  return suite;
}

/** Ce qui se règle dans le panneau, pour le nombre affiché sur le bouton. */
export const nombreActifs = (f: ReturnType<typeof lireFiltres>) =>
  [f.taille, f.couleur, f.prixMin ?? f.prixMax, f.tri].filter((v) => v !== undefined).length;

const ORDRE = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL'];
const rang = (t: string) => { const i = ORDRE.indexOf(t.toUpperCase()); return i >= 0 ? i : /^\d/.test(t) ? 100 + parseFloat(t) : 1000; };
/** S, M, L, XL, puis 36, 38, puis le reste. */
export const trierTailles = (tailles: Iterable<string>) => [...new Set(tailles)].sort((a, b) => rang(a) - rang(b) || a.localeCompare(b, 'fr'));
