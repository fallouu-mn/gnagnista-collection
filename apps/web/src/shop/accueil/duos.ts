import type { ProduitCarte, ProduitDetail } from '@gnagnista/shared';

export type Duo = [ProduitCarte, ProduitCarte];
const MAX = 2;

/** Des paires reliées par la vendeuse avec « Compléter la tenue ». Chaque article n'y est qu'une fois, avec une photo et du stock. */
export function duosDe(fiches: ProduitDetail[]): Duo[] {
  const pris = new Set<string>();
  const libre = (p: ProduitCarte) => p.stockTotal > 0 && p.photos.length > 0 && !pris.has(p.id);
  const duos: Duo[] = [];
  for (const p of fiches) {
    const autre = libre(p) && p.tenue.find(libre);
    if (!autre || duos.length === MAX) continue;
    duos.push([p, autre]);
    pris.add(p.id).add(autre.id);
  }
  return duos;
}
