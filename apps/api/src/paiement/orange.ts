import type { AccesOrange } from '../config';
import type { FournisseurLien } from './fournisseur';

/**
 * Orange Money (Sonatel). Le compte marchand n'est pas ouvert et sa documentation n'est pas dans docs/orange-money/ :
 * ce fournisseur renvoie toujours null, et la cliente paie en mode manuel. Ne rien inventer ici, voir prompts/5-activer-paiement.md.
 */
export function creerOrange(_acces: AccesOrange | null): FournisseurLien {
  return { creerLien: async () => null };
}
