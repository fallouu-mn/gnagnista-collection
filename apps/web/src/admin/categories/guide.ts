import { detailTaille, type LigneGuide, type ProduitAdmin } from '@gnagnista/shared';

export const LIGNE_VIDE: LigneGuide = { taille: '', poitrine: '', hanches: '' };

/** Pour commencer : les tailles déjà utilisées par les articles. Les mesures restent à remplir. */
export function guideDepart(produits: ProduitAdmin[]): LigneGuide[] {
  const tailles = [...new Set(produits.flatMap((p) => p.variantes.map((v) => v.taille)))].filter((t) => t !== 'Taille unique').slice(0, 20);
  return tailles.length ? tailles.map((taille) => ({ ...LIGNE_VIDE, taille })) : [LIGNE_VIDE];
}

/** Ce qui part au serveur : sans les lignes vides, et `null` quand il ne reste rien. */
export function lireGuide(lignes: LigneGuide[]): { guide: LigneGuide[] | null } | { erreur: string } {
  const nettes = lignes.map((l) => ({ taille: l.taille.trim(), poitrine: l.poitrine.trim(), hanches: l.hanches.trim() })).filter((l) => l.taille || l.poitrine || l.hanches);
  if (nettes.some((l) => !l.taille)) return { erreur: 'Une ligne du guide n’a pas de taille.' };
  const sansMesure = nettes.find((l) => !l.poitrine && !l.hanches);
  if (sansMesure) return { erreur: `Écrivez les mesures de la ${detailTaille(sansMesure.taille)}, ou retirez la ligne.` };
  return { guide: nettes.length ? nettes : null };
}
