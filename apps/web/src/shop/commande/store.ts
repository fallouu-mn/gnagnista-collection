import type { Moyen } from '@gnagnista/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useReglages } from '../outils';

export interface Infos { prenom: string; /** Tel qu'écrit par la cliente. */ telephone: string; quartier: string; mode: 'LIVRAISON' | 'RETRAIT' }

/** Déjà remplies à la commande suivante. */
export const useInfos = create<Infos>()(persist(() => ({ prenom: '', telephone: '', quartier: '', mode: 'LIVRAISON' as Infos['mode'] }), { name: 'gc-infos', version: 1 }));

/** La commande en cours sur cet appareil. Le jeton prouve qu'elle est à elle : sans lui, le serveur ne répond pas. */
export interface CommandeEnCours {
  reference: string;
  jeton: string;
  moyen: Moyen | null;
  /** A_PAYER : le panneau revient après un rechargement. PRETE : le message attend dans WhatsApp, jusqu'à ce que la cliente dise l'avoir envoyé. */
  etape: 'A_PAYER' | 'PRETE';
  whatsappUrl: string | null;
  lignes: { varianteId: string; quantite: number }[];
  creeLe: number;
  /** Pour l'écran de merci. Absents d'une commande gardée avant lui. */
  prenom?: string;
  mode?: Infos['mode'];
}

/** La cliente a dit que son message est parti. Rien n'en est gardé sur l'appareil. */
export type CommandeEnvoyee = Pick<CommandeEnCours, 'reference' | 'moyen' | 'prenom' | 'mode'>;

export const useCommande = create<{ commande: CommandeEnCours | null }>()(persist(() => ({ commande: null as CommandeEnCours | null }), { name: 'gc-commande', version: 1 }));
export const garderCommande = (commande: CommandeEnCours | null): void => { useCommande.setState({ commande }); };

const UNE_SEMAINE = 7 * 86_400_000;
/** Un paiement attendu revient toujours ; « Avez-vous envoyé votre message ? » pendant une semaine, tant qu'elle n'a pas répondu. */
export const aRappeler = (c: CommandeEnCours | null, maintenant: number): boolean => !!c && (c.etape === 'A_PAYER' || maintenant - c.creeLe < UNE_SEMAINE);

export type Etape = 'panier' | 'infos' | 'paiement';

/** Ce qui est affiché. Rien n'est gardé. `vu` : le panier accepté en passant aux infos (changements.ts). */
export const useVue = create<{ etape: Etape; sens: 1 | -1; panneau: boolean; merci: CommandeEnvoyee | null; avertissement: string | null; vu: string | null }>(() => ({ etape: 'panier', sens: 1, panneau: false, merci: null, avertissement: null, vu: null }));
const ORDRE: Etape[] = ['panier', 'infos', 'paiement'];
export const allerA = (etape: Etape): void => useVue.setState((s) => ({ etape, sens: ORDRE.indexOf(etape) >= ORDRE.indexOf(s.etape) ? 1 : -1 }));
export const ouvrirPanneau = (): void => useVue.setState({ panneau: true, merci: null });
export const fermerPanneau = (): void => useVue.setState({ panneau: false });

/** Le prénom de Gnagna, pris dans les réglages. */
export const useVendeuse = () => useReglages()?.apropos.nom.split(' ')[0] || 'La vendeuse';
