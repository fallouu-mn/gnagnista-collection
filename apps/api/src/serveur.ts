import { fileURLToPath } from 'node:url';
import { creerApp } from './app';
import { ouvrirBase } from './base';
import { chargerEnv, lireConfig } from './config';
import { creerContexte } from './contexte';
import { creerJournal, resumeErreur } from './journal';
import { preparerBase } from './preparation';
import { suivreMediasDuSite } from './services/medias-du-site';
import { programmerTaches } from './services/taches';

chargerEnv();
const config = lireConfig(process.env);
const journal = creerJournal();
if (!config.databaseUrl) journal.warn('DATABASE_URL est vide : le serveur démarre sans base.');

const contexte = config.databaseUrl ? creerContexte({ base: ouvrirBase(config.databaseUrl), config, journal }) : undefined;
if (contexte && config.preparerBase) {
  try {
    await preparerBase(contexte.base, config.databaseUrl!, journal);
  } catch (erreur) {
    // Sans ses tables, le site ne servirait que des erreurs. L'hébergeur garde l'ancienne version en ligne, ou relance.
    journal.fatal(resumeErreur(erreur), 'la base n’est pas prête : le site ne démarre pas');
    process.exit(1);
  }
}
const dossierSite = config.production ? fileURLToPath(new URL('../../web/dist', import.meta.url)) : undefined;
const app = creerApp({
  config,
  journal,
  contexte,
  dossierSite,
});

const serveur = app.listen(config.port, (erreur) => {
  if (erreur) {
    journal.fatal(resumeErreur(erreur), `impossible d’écouter sur le port ${config.port}`);
    process.exit(1);
  }
  journal.info(`serveur prêt sur le port ${config.port}`);
});
const arreterTaches = contexte && programmerTaches(contexte);
// Seulement en ligne : un essai sur le PC n'envoie rien à Cloudinary.
const arreterMedias = contexte && dossierSite && config.siteUrl.startsWith('https://') ? suivreMediasDuSite(contexte, dossierSite) : undefined;

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    arreterTaches?.();
    arreterMedias?.();
    serveur.close(() => void Promise.resolve(contexte?.base.$disconnect()).finally(() => process.exit(0)));
  });
}
