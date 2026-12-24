import type { CommandeAdmin, Statut } from '@gnagnista/shared';

export const NOM_STATUT: Record<Statut, string> = {
  NOUVELLE: 'Nouvelle', PAIEMENT_ATTENDU: 'Paiement attendu', A_VERIFIER: 'À vérifier', CONFIRMEE: 'Confirmée', LIVREE: 'Livrée', ANNULEE: 'Annulée',
};

export const aTraiter = (c: Pick<CommandeAdmin, 'statut'>): boolean => c.statut === 'NOUVELLE' || c.statut === 'A_VERIFIER';

/** À traiter d'abord : les paiements à vérifier, puis les nouvelles. Le reste garde son ordre, du plus récent au plus ancien. */
export function trierCommandes(l: CommandeAdmin[]): CommandeAdmin[] {
  const rang = (c: CommandeAdmin) => (c.statut === 'A_VERIFIER' ? 0 : c.statut === 'NOUVELLE' ? 1 : 2);
  return [...l].sort((a, b) => rang(a) - rang(b));
}

export const lieu = (c: Pick<CommandeAdmin, 'mode' | 'quartier'>): string => (c.mode === 'RETRAIT' ? 'retrait sur place' : (c.quartier ?? 'livraison'));
