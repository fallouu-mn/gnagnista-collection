/** « Robe Léopard » et « robe leopard » deviennent la même chose. */
export const sansAccent = (texte: string) => texte.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’]/g, "'").toLowerCase().trim();

/** Adresse lisible : « Robe d'été » devient « robe-d-ete ». */
export const versSlug = (texte: string) => sansAccent(texte).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Le premier slug libre : robe-awa, robe-awa-2, robe-awa-3. */
export async function slugLibre(nom: string, secours: string, pris: (slug: string) => Promise<boolean>): Promise<string> {
  const debut = versSlug(nom) || secours;
  let slug = debut;
  for (let n = 2; await pris(slug); n++) slug = `${debut}-${n}`;
  return slug;
}
