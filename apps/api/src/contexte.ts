import type { Base } from './base';
import type { Config } from './config';
import type { Journal } from './journal';
import { creerLimites, type Limites } from './limites';
import type { FournisseurLien } from './paiement/fournisseur';
import { creerOrange } from './paiement/orange';
import { creerVersion, type Version } from './version';

/** Ce dont les services ont besoin. Les tests remplacent l'horloge, le réseau et Orange. */
export interface Contexte {
  base: Base;
  config: Config;
  journal: Journal;
  maintenant: () => Date;
  limites: Limites;
  /** Dit aux pages ouvertes chez les clientes que la boutique a changé. */
  version: Version;
  orange: FournisseurLien;
  /** Appels à Cloudinary. */
  reseau: typeof fetch;
  /** Fichiers du site servis par Cloudinary : « /videos/v1.mp4 » et son adresse. */
  mediasDuSite: Map<string, string>;
  /** Part de l'offre Cloudinary déjà prise, en pour cent. null : pas encore lue, ou illisible. Voir services/quota.ts. */
  quota: { part: number | null };
}

export type OptionsContexte = Pick<Contexte, 'base' | 'config' | 'journal'> & Partial<Contexte>;

export function creerContexte(o: OptionsContexte): Contexte {
  const maintenant = o.maintenant ?? (() => new Date());
  return { maintenant, limites: creerLimites(maintenant), version: creerVersion(maintenant), orange: creerOrange(o.config.orange), reseau: fetch, mediasDuSite: new Map(), quota: { part: null }, ...o };
}
