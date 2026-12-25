import { numeroLocal } from './paiement';

const VIDE = 'Écrivez votre numéro de téléphone.';
const SENEGAL = 'Écrivez les 9 chiffres de votre mobile, comme 77\u00a0123\u00a045\u00a067.';
const AILLEURS = 'Hors du Sénégal, commencez par + et l’indicatif du pays, comme +33\u00a06\u00a012\u00a034\u00a056\u00a078.';
const FAUX = 'Ce numéro ne semble pas complet. Vérifiez-le, avec + et l’indicatif du pays.';

/** Vrai dès que la cliente écrit elle-même un indicatif : « +33… » ou « 0033… ». Sinon, le numéro est du Sénégal. */
export const avecIndicatif = (saisie: string): boolean => /^\s*(\+|00)/.test(saisie);

/** Lit un numéro écrit à la main. Rend « +221771234567 », ou le message à montrer. Relire un numéro déjà rendu ne le change pas. */
export function lireTelephone(saisie: string): { numero: string } | { erreur: string } {
  // « +33 (0)6 12… » : ce zéro ne se compose pas depuis l'étranger.
  const texte = saisie.replace(/\(0\)/g, '').trim();
  let n = texte.replace(/\D/g, '');
  if (!texte) return { erreur: VIDE };
  if (/[^\d\s+().\-/]/.test(texte)) return { erreur: SENEGAL };
  if (!avecIndicatif(texte)) {
    if (/^7\d{8}$/.test(n)) return { numero: `+221${n}` };
    if (/^2217\d{8}$/.test(n)) return { numero: `+${n}` };
    return { erreur: /^0\d{8,}$/.test(n) || n.length > 9 ? AILLEURS : SENEGAL };
  }
  n = n.replace(/^00/, '').replace(/^330/, '33');
  if (n.startsWith('221')) return /^2217\d{8}$/.test(n) ? { numero: `+${n}` } : { erreur: SENEGAL };
  return (n.startsWith('33') ? /^33[1-9]\d{8}$/ : /^[1-9]\d{7,14}$/).test(n) ? { numero: `+${n}` } : { erreur: FAUX };
}

/** Pour lire à l'écran, avec ou sans « + » au départ : « +221 78 365 59 83 ». */
export function numeroAffiche(numero: string): string {
  const n = numero.replace(/\D/g, '');
  if (/^221\d{9}$/.test(n)) return `+221 ${numeroLocal(n)}`;
  return `+${n.replace(/^33(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/, '33 $1 $2 $3 $4 $5')}`;
}
