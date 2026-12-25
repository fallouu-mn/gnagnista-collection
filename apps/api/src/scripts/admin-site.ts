/** npm run admin:site : comme admin:create, depuis le PC, sur la base du site en ligne. Ne lit pas .env et ne garde pas l'adresse. */
import { ouvrirBase } from '../base';
import { resumeErreur } from '../journal';
import { creerCompteDuSite } from './compte';

try {
  await creerCompteDuSite(ouvrirBase, { entree: process.stdin, sortie: process.stdout });
} catch (erreur) {
  const { message, code, nom } = resumeErreur(erreur);
  console.error(message ?? `La base ne répond pas comme prévu (${code ?? nom}). Vérifiez l’adresse copiée dans Neon.`);
  process.exitCode = 1;
}
