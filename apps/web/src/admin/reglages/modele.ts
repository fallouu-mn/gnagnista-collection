import { type ModifReglages, ModifReglagesSchema, numeroLocal, type ReglagesAdmin, REGLAGES_PROTEGES } from '@gnagnista/shared';

export interface SaisieReglages { numeroWhatsapp: string; numeroPaiement: string; beneficiaire: string; lienWave: string; seuilStock: number; tiktok: string; snapchat: string }
export type ErreursReglages = Partial<Record<keyof SaisieReglages, string>>;
type Envoi = Omit<ModifReglages, 'motDePasse'>;

export const saisieDe = (r: ReglagesAdmin): SaisieReglages => ({
  numeroWhatsapp: numeroLocal(r.numeroWhatsapp), numeroPaiement: numeroLocal(r.numeroPaiement), beneficiaire: r.beneficiaire, lienWave: r.lienWave ?? '',
  seuilStock: r.seuilStock, tiktok: r.tiktok ?? '', snapchat: r.snapchat ?? '',
});

/** Neuf chiffres : un numéro du Sénégal, on ajoute l'indicatif. Un autre pays s'écrit avec le sien. */
export function versNumero(saisie: string): string {
  const n = saisie.replace(/\D/g, '').replace(/^00/, '');
  return n.length === 9 ? `221${n}` : n;
}

const versAdresse = (saisie: string): string | null => {
  const t = saisie.trim();
  return !t ? null : /^[a-z]+:\/\//i.test(t) ? t : `https://${t}`;
};

const NUMERO = 'Vérifiez le numéro : neuf chiffres, par exemple 78 365 59 83.';
const ADRESSE = 'Collez l’adresse complète de votre page, qui commence par https://';

/** Seulement ce qui a changé. `protege` : le mot de passe est à redemander. */
export function lireReglages(s: SaisieReglages, r: ReglagesAdmin): { modif: Envoi; protege: boolean } | { erreurs: ErreursReglages } {
  const voulus = {
    numeroWhatsapp: versNumero(s.numeroWhatsapp), numeroPaiement: versNumero(s.numeroPaiement), beneficiaire: s.beneficiaire.trim(), lienWave: s.lienWave.trim() || null,
    seuilStock: s.seuilStock, tiktok: versAdresse(s.tiktok), snapchat: versAdresse(s.snapchat),
  };
  const modif = Object.fromEntries(Object.entries(voulus).filter(([cle, v]) => v !== r[cle as keyof typeof voulus])) as Envoi;
  const erreurs: ErreursReglages = {};
  // Le mot de passe se demande après : ici, il ne doit pas cacher les autres erreurs.
  const lu = ModifReglagesSchema.safeParse({ ...modif, motDePasse: 'à demander' });
  for (const i of lu.error?.issues ?? []) {
    const cle = i.path[0] as keyof SaisieReglages;
    erreurs[cle] ??= cle === 'tiktok' || cle === 'snapchat' ? ADRESSE : i.message;
  }
  for (const cle of ['numeroWhatsapp', 'numeroPaiement'] as const) {
    const n = modif[cle];
    if (n !== undefined && (n.length < 10 || (n.startsWith('221') && n.length !== 12))) erreurs[cle] = NUMERO;
  }
  return Object.keys(erreurs).length ? { erreurs } : { modif, protege: REGLAGES_PROTEGES.some((c) => c in modif) };
}

/** Les anciennes valeurs de ce qui a changé, pour « Annuler ». */
export const avantDe = (modif: Envoi, r: ReglagesAdmin): Envoi => Object.fromEntries(Object.keys(modif).map((cle) => [cle, r[cle as keyof ReglagesAdmin]]));
