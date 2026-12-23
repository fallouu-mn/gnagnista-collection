export const MOYENS = ['WAVE', 'ORANGE_MONEY'] as const;
export type Moyen = (typeof MOYENS)[number];
export const NOM_MOYEN: Record<Moyen, string> = { WAVE: 'Wave', ORANGE_MONEY: 'Orange Money' };

/** Ce que l'écran de paiement affiche. Rien d'autre ne décide du mode. */
export type OptionPaiement =
  | { mode: 'lien'; moyen: Moyen; montant: number; beneficiaire: string; url: string }
  | { mode: 'manuel'; moyen: Moyen; montant: number; beneficiaire: string; numero: string };

export interface ReglagesPaiement {
  beneficiaire: string;
  /** Numéro du compte Wave et Orange Money, format international sans "+". */
  numero: string;
  /** Lien marchand collé dans les réglages. Vide tant que le compte n'est pas ouvert. */
  lienWave?: string | null;
}

export function lienWaveValide(lien: string): boolean {
  try {
    const u = new URL(lien);
    return u.protocol === 'https:' && u.hostname === 'pay.wave.com' && !u.username && !u.port && u.pathname.startsWith('/m/');
  } catch {
    return false;
  }
}

export function lienWave(lien: string, montant: number): string {
  if (!lienWaveValide(lien)) throw new Error('Le lien Wave doit commencer par https://pay.wave.com/m/');
  verifierMontant(montant);
  const u = new URL(lien);
  u.searchParams.set('amount', String(montant));
  return u.href;
}

/**
 * Choisit entre le lien et le mode manuel.
 * `lienOrange` vient du serveur (Sonatel) ; null si le compte marchand n'est pas prêt ou ne répond pas.
 */
export function optionPaiement(moyen: Moyen, montant: number, r: ReglagesPaiement, lienOrange?: string | null): OptionPaiement {
  verifierMontant(montant);
  const base = { moyen, montant, beneficiaire: r.beneficiaire };
  if (moyen === 'WAVE' && r.lienWave && lienWaveValide(r.lienWave)) {
    return { ...base, mode: 'lien', url: lienWave(r.lienWave, montant) };
  }
  if (moyen === 'ORANGE_MONEY' && lienOrange) {
    return { ...base, mode: 'lien', url: lienOrange };
  }
  return { ...base, mode: 'manuel', numero: numeroLocal(r.numero) };
}

/** 221783655983 devient "78 365 59 83". */
export function numeroLocal(numero: string): string {
  const n = numero.replace(/\D/g, '').replace(/^221(?=\d{9}$)/, '');
  return n.replace(/^(\d{2})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4');
}

function verifierMontant(montant: number): void {
  if (!Number.isSafeInteger(montant) || montant <= 0) throw new Error(`Montant invalide : ${montant}`);
}
