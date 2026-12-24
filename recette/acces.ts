/** Compte et base de la recette : inventés, sur cet ordinateur seulement. */
export const VENDEUSE = { email: 'vendeuse@exemple.test', motDePasse: 'mot-de-passe-de-recette' };
/** Un vrai téléphone : le serveur ne compte pas les visites d'un navigateur « Headless ». */
export const NAVIGATEUR = 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';
/** Le serveur y écrit l'adresse de sa base locale. */
export const ACCES = new URL('../node_modules/.cache/recette.json', import.meta.url);
