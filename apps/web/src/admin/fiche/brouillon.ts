import type { ProduitAdmin } from '@gnagnista/shared';
import { memoire } from '../memoire';
import { depuisProduit, type Fiche } from './modele';

interface Garde { v: 1; origine: string; fiche: Fiche }
const cle = (id: string | undefined) => `gc-admin-brouillon:${id ?? 'nouveau'}`;

/** Empreinte de l'article, sans son stock, et avec sa promo même finie : la fin d'une promo n'efface pas la saisie. Si elle a changé, le brouillon parle d'une ancienne fiche. */
function origine(p: ProduitAdmin | undefined): string {
  if (!p) return '';
  const { photos, ...fiche } = depuisProduit(p, new Date(0));
  return JSON.stringify([fiche, photos.map((x) => x.cloudinaryId)]);
}

/** Gardé sur l'appareil à chaque saisie : ni coupure ni appel ne fait perdre la fiche. */
export const brouillon = {
  lire(p?: ProduitAdmin): Fiche | null {
    const lu = memoire.lire<Garde>(cle(p?.id));
    return lu?.v === 1 && lu.origine === origine(p) ? lu.fiche : null;
  },
  garder: (fiche: Fiche, p?: ProduitAdmin): boolean => memoire.ecrire(cle(p?.id), { v: 1, origine: origine(p), fiche } satisfies Garde),
  effacer: (id?: string): void => memoire.effacer(cle(id)),
};
