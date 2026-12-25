import type { CommandeAdmin, Statut } from '@gnagnista/shared';

export const NOM_STATUT: Record<Statut, string> = {
  NOUVELLE: 'Nouvelle', PAIEMENT_ATTENDU: 'Paiement attendu', A_VERIFIER: 'À vérifier', CONFIRMEE: 'Confirmée', LIVREE: 'Livrée', ANNULEE: 'Annulée',
};

/** Les filtres de la liste, dans l'ordre du travail. « Paiement attendu » est rangé à part, à la fin. */
export const FILTRES: { statut?: Statut; nom: string }[] = [
  { nom: 'Toutes' }, { statut: 'A_VERIFIER', nom: 'À vérifier' }, { statut: 'NOUVELLE', nom: 'Nouvelles' }, { statut: 'CONFIRMEE', nom: 'Confirmées' },
  { statut: 'LIVREE', nom: 'Livrées' }, { statut: 'ANNULEE', nom: 'Annulées' }, { statut: 'PAIEMENT_ATTENDU', nom: 'Paiement attendu' },
];

export const aTraiter = (c: Pick<CommandeAdmin, 'statut'>): boolean => c.statut === 'NOUVELLE' || c.statut === 'A_VERIFIER';

/** À traiter d'abord : les paiements à vérifier, puis les nouvelles. Le reste garde son ordre, du plus récent au plus ancien. */
export function trierCommandes(l: CommandeAdmin[]): CommandeAdmin[] {
  const rang = (c: CommandeAdmin) => (c.statut === 'A_VERIFIER' ? 0 : c.statut === 'NOUVELLE' ? 1 : 2);
  return [...l].sort((a, b) => rang(a) - rang(b));
}

/** Ce qui remplace le prénom, une fois les informations effacées. */
export const nomCliente = (c: Pick<CommandeAdmin, 'prenom'>): string => c.prenom ?? 'Cliente effacée';

export const lieu = (c: Pick<CommandeAdmin, 'mode' | 'quartier'>): string => (c.mode === 'RETRAIT' ? 'retrait sur place' : (c.quartier ?? 'livraison'));

const RETOURS: Partial<Record<Statut, Partial<Record<Statut, Statut[]>>>> = {
  NOUVELLE: { CONFIRMEE: ['ANNULEE', 'NOUVELLE'], ANNULEE: ['NOUVELLE'] },
  CONFIRMEE: { ANNULEE: ['NOUVELLE', 'CONFIRMEE'] },
  ANNULEE: { NOUVELLE: ['ANNULEE'] },
};
/**
 * Les passages à refaire pour « Annuler », tous permis par PASSAGES, avec le stock remis comme avant.
 * Rien : le retour est impossible, par exemple après « Argent reçu » ou « Livrée ». Le toast ne propose alors pas d'annuler.
 */
export const retour = (avant: Statut, apres: Statut): Statut[] | undefined => RETOURS[avant]?.[apres];
