import { type Apropos, AproposSchema } from '@gnagnista/shared';

type Cle = keyof Apropos;
interface DescriptionChamp { cle: Exclude<Cle, 'photo'>; label: string; court: string; aide?: string; exemple?: string; max?: number; genre?: 'texte' | 'mois' }

/** Tous les champs du contrat, avec les questions de la maquette. `court` sert à dire ce qui manque. */
export const CHAMPS: DescriptionChamp[] = [
  { cle: 'nom', label: 'Votre nom', court: 'votre nom', exemple: 'Gnagna Diouf', max: 60 },
  { cle: 'titre', label: 'Votre titre', court: 'votre titre', aide: 'Il s’affiche en grand sur votre page.', exemple: 'Miss Grand Bal 2025', max: 80 },
  { cle: 'activite', label: 'Votre activité', court: 'votre activité', exemple: 'Mannequin…', max: 160 },
  { cle: 'diplome', label: 'Votre diplôme', court: 'votre diplôme', exemple: 'Licence en…', max: 160 },
  { cle: 'histoire', label: 'Votre histoire', court: 'votre histoire', aide: 'Comment avez-vous commencé ? Qu’est-ce que vous aimez dans vos tenues ? Pour qui les choisissez-vous ?', exemple: 'J’ai commencé…', max: 4000, genre: 'texte' },
  { cle: 'lancement', label: 'Quand avez-vous lancé la marque ?', court: 'la date de lancement', aide: 'Le site calcule la durée tout seul.', exemple: '2026-12', genre: 'mois' },
  { cle: 'ville', label: 'Votre ville ou quartier', court: 'votre ville', exemple: 'Dakar', max: 60 },
  { cle: 'zones', label: 'Où livrez-vous ?', court: 'où vous livrez', exemple: 'Partout dans le monde', max: 200 },
  { cle: 'delai', label: 'En combien de temps ?', court: 'le délai de livraison', exemple: '24 à 48 h', max: 80 },
  { cle: 'fraisLivraison', label: 'Prix de la livraison', court: 'le prix de la livraison', exemple: 'Selon le quartier', max: 120 },
  { cle: 'retrait', label: 'La cliente peut venir sur place ?', court: 'le retrait sur place', aide: 'Laissez vide pour proposer seulement la livraison.', exemple: 'Oui, à Thiaroye', max: 120 },
  { cle: 'echanges', label: 'Échanges et retours', court: 'les échanges', exemple: 'Sous 3 jours, article non porté', max: 200 },
  { cle: 'horaires', label: 'Quand répondez-vous ?', court: 'vos horaires', exemple: 'Tous les jours, de 9 h à 21 h', max: 120 },
];

/** Les champs du contrat qui restent vides. La boutique les cache. */
export const manquants = (a: Apropos): Cle[] => (Object.keys(a) as Cle[]).filter((c) => !a[c]?.trim());

/** 100 seulement quand tout est rempli. */
export function completion(a: Apropos): number {
  const n = Object.keys(a).length;
  return Math.floor(((n - manquants(a).length) / n) * 100);
}

/** « votre photo, où vous livrez et vos horaires » */
export function resteAFaire(a: Apropos): string {
  const vides = manquants(a);
  return new Intl.ListFormat('fr', { type: 'conjunction' }).format([...(vides.includes('photo') ? ['votre photo'] : []), ...CHAMPS.filter((c) => vides.includes(c.cle)).map((c) => c.court)]);
}

/** Les textes nettoyés, prêts à envoyer, ou les champs à corriger. */
export function lireApropos(a: Apropos): { apropos: Apropos } | { erreurs: Partial<Record<Cle, string>> } {
  const lu = AproposSchema.safeParse(a);
  return lu.success ? { apropos: lu.data } : { erreurs: Object.fromEntries(lu.error.issues.map((i) => [i.path[0], i.message])) };
}
