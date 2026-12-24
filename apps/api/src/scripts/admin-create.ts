/** npm run admin:create : crée le compte vendeuse, ou change son mot de passe. */
import { ouvrirBase } from '../base';
import { chargerEnv, lireConfig } from '../config';
import { resumeErreur } from '../journal';
import { creerCompte } from './compte';

chargerEnv();
try {
  const base = ouvrirBase(lireConfig(process.env).databaseUrl);
  try {
    await creerCompte(base, { entree: process.stdin, sortie: process.stdout });
  } finally {
    await base.$disconnect();
  }
} catch (erreur) {
  const { message, code, nom } = resumeErreur(erreur);
  console.error(message ?? `La base ne répond pas comme prévu (${code ?? nom}).`);
  process.exitCode = 1;
}
