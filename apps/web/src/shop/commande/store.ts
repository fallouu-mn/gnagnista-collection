import { type Moyen, NouvelleCommandeSchema } from '@gnagnista/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Infos { prenom: string; quartier: string; mode: 'LIVRAISON' | 'RETRAIT' }

/** Déjà remplies à la commande suivante. */
export const useInfos = create<Infos>()(persist(() => ({ prenom: '', quartier: '', mode: 'LIVRAISON' as Infos['mode'] }), { name: 'gc-infos', version: 1 }));

/** Les messages sont ceux du serveur : le même schéma vérifie des deux côtés. */
export function erreursInfos(infos: Infos): Partial<Record<'prenom' | 'quartier', string>> {
  const lu = NouvelleCommandeSchema.safeParse({ ...infos, lignes: [{ varianteId: '-', quantite: 1 }], paiement: null, totalVu: 0 });
  return lu.success ? {} : Object.fromEntries(lu.error.issues.map((i) => [i.path[0], i.message]).reverse());
}

/** La commande en cours sur cet appareil. Le jeton prouve qu'elle est à elle : sans lui, le serveur ne répond pas. */
export interface CommandeEnCours {
  reference: string;
  jeton: string;
  moyen: Moyen | null;
  /** A_PAYER : le panneau revient après un rechargement. PRETE : le message attend dans WhatsApp. */
  etape: 'A_PAYER' | 'PRETE';
  whatsappUrl: string | null;
  lignes: { varianteId: string; quantite: number }[];
  creeLe: number;
}

export const useCommande = create<{ commande: CommandeEnCours | null }>()(persist(() => ({ commande: null as CommandeEnCours | null }), { name: 'gc-commande', version: 1 }));
export const garderCommande = (commande: CommandeEnCours | null): void => { useCommande.setState({ commande }); };

const UNE_HEURE = 3_600_000;
/** Un paiement attendu revient toujours ; « C'est prêt » seulement si on vient de partir vers WhatsApp. */
export const aRappeler = (c: CommandeEnCours | null, maintenant: number): boolean => !!c && (c.etape === 'A_PAYER' || maintenant - c.creeLe < UNE_HEURE);

export type Etape = 'panier' | 'infos' | 'paiement';

/** Ce qui est affiché. Rien n'est gardé. */
export const useVue = create<{ etape: Etape; sens: 1 | -1; panneau: boolean; avertissement: string | null; notes: Record<string, string> }>(() => ({ etape: 'panier', sens: 1, panneau: false, avertissement: null, notes: {} }));
const ORDRE: Etape[] = ['panier', 'infos', 'paiement'];
export const allerA = (etape: Etape): void => useVue.setState((s) => ({ etape, sens: ORDRE.indexOf(etape) >= ORDRE.indexOf(s.etape) ? 1 : -1 }));
export const ouvrirPanneau = (): void => useVue.setState({ panneau: true });
export const fermerPanneau = (): void => useVue.setState({ panneau: false });
