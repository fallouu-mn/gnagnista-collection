import { create } from 'zustand';

export interface MessageToast {
  texte: string;
  detail?: string;
  image?: string;
  action?: { texte: string; faire: () => void };
  /** Affiche « Annuler » et laisse 6 secondes au lieu de 4. */
  annuler?: () => void;
  /** Reste affiché jusqu'à ce qu'on le ferme. */
  erreur?: boolean;
  /** Même clé que le toast ouvert : il se met à jour sur place au lieu d'être remplacé. */
  cle?: string;
}

interface Ouvert extends MessageToast { cle: string; version: number; duree: number | null }

export const useToasts = create<{ ouvert: Ouvert | null }>(() => ({ ouvert: null }));
let version = 0;

/** Un seul toast à la fois : le nouveau remplace l'ancien. */
export function toast(message: MessageToast): void {
  version += 1;
  useToasts.setState({ ouvert: { ...message, cle: message.cle ?? `toast-${version}`, version, duree: message.erreur ? null : message.annuler ? 6000 : 4000 } });
}

export const fermerToast = (): void => useToasts.setState({ ouvert: null });
