import { fileURLToPath } from 'node:url';
import { creerApp } from './app';
import { ouvrirBase } from './base';
import { chargerEnv, lireConfig } from './config';
import { creerContexte } from './contexte';
import { creerJournal, resumeErreur } from './journal';
import { programmerTaches } from './services/taches';

chargerEnv();
const config = lireConfig(process.env);
const journal = creerJournal();
if (!config.databaseUrl) journal.warn('DATABASE_URL est vide : le serveur démarre sans base.');

const contexte = config.databaseUrl ? creerContexte({ base: ouvrirBase(config.databaseUrl), config, journal }) : undefined;
const app = creerApp({
  config,
  journal,
  contexte,
  dossierSite: config.production ? fileURLToPath(new URL('../../web/dist', import.meta.url)) : undefined,
});

const serveur = app.listen(config.port, (erreur) => {
  if (erreur) {
    journal.fatal(resumeErreur(erreur), `impossible d’écouter sur le port ${config.port}`);
    process.exit(1);
  }
  journal.info(`serveur prêt sur le port ${config.port}`);
});
const arreterTaches = contexte && programmerTaches(contexte);

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    arreterTaches?.();
    serveur.close(() => void Promise.resolve(contexte?.base.$disconnect()).finally(() => process.exit(0)));
  });
}
