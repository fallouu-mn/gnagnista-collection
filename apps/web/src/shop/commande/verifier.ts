import { NouvelleCommandeSchema } from '@gnagnista/shared';
import type { Infos } from './store';

export type ErreursInfos = Partial<Record<'prenom' | 'telephone' | 'quartier', string>>;

/** Les messages sont ceux du serveur : le même schéma vérifie des deux côtés. Chargé à part : la bibliothèque des schémas pèse lourd, et ne sert qu'ici. */
export function erreursInfos(infos: Infos): ErreursInfos {
  const lu = NouvelleCommandeSchema.safeParse({ ...infos, lignes: [{ varianteId: '-', quantite: 1 }], paiement: null, totalVu: 0 });
  return lu.success ? {} : Object.fromEntries(lu.error.issues.map((i) => [i.path[0], i.message]).reverse());
}
