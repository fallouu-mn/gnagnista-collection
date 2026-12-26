import { avisPubliable } from '@gnagnista/shared';

/** Les trois réponses proposées à la cliente. */
export const REPONSES = ['Très satisfaite', 'Satisfaite', 'Pas satisfaite'] as const;

/** Le message de la maquette. Il demande aussi l'accord : sans lui, rien n'est publié. */
export function messageDemande(nom: string): string {
  const prenom = nom.trim().split(/\s+/)[0]?.replace(/[*_~`]/g, '');
  return `Bonjour${prenom ? ` ${prenom}` : ''} ! Merci pour votre achat chez Gnagnista Collection. Êtes-vous contente de votre tenue ? Répondez par 1, 2 ou 3 :\n${REPONSES.map((r, i) => `${i + 1}. ${r}`).join('\n')}\nEt si vous voulez, ajoutez une phrase. Je peux afficher votre réponse et votre nom sur mon site ?`;
}

/** Elle a répondu « 1 » : le mot s'écrit devant sa phrase, à la place d'un autre choix. */
export function avecReponse(message: string, reponse: string): string {
  const ancienne = REPONSES.find((r) => message.startsWith(r));
  const phrase = (ancienne ? message.slice(ancienne.length).replace(/^[.,\s]+/, '') : message).trim();
  return phrase ? `${reponse}. ${phrase}` : reponse;
}

export const reponseDe = (message: string): string | undefined => REPONSES.find((r) => message.startsWith(r));

/** Ce qui empêche de publier. `avisPubliable` décide, ici on explique seulement. */
export function blocage(a: { message: string; accord: boolean }): { message?: string; accord?: string } {
  if (avisPubliable(a)) return {};
  return { ...(!a.message.trim() && { message: 'Recopiez son message avant de publier.' }), ...(!a.accord && { accord: 'Il faut l’accord de la cliente pour afficher son avis.' }) };
}

/** Les mots d'une cliente ne se gardent pas sans son accord. Une fiche encore vide s'enregistre, et un avis affiché se masque toujours : elle a pu changer d'avis. */
export const sansAccord = (a: { message: string; accord: boolean }, affiche: boolean): boolean => !affiche && !!a.message.trim() && !a.accord;
