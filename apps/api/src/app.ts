import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Config } from './config';
import type { Contexte } from './contexte';
import { gererErreurs, routeInconnue } from './erreurs';
import { horsDeGoogle, pageControle } from './essai';
import { type Journal, journalRequetes } from './journal';
import { routesApi } from './routes';
import { referencement, servirSite } from './site';

interface Options {
  config: Pick<Config, 'siteUrl' | 'essai' | 'relais'>;
  journal: Journal;
  /** Absent si DATABASE_URL est vide : seul /api/sante répond alors. */
  contexte?: Contexte;
  /** Dossier du site construit. Absent en développement : Vite le sert. */
  dossierSite?: string;
}

export function creerApp({ config, journal, contexte, dossierSite }: Options): Express {
  const app = express();
  app.set('trust proxy', config.relais);
  if (config.essai) app.use(horsDeGoogle);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        // Cloudinary : photos et vidéos affichées, puis envoi direct depuis l'admin.
        imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
        mediaSrc: ["'self'", 'blob:', 'https://res.cloudinary.com'],
        connectSrc: ["'self'", 'https://api.cloudinary.com'],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: config.siteUrl.startsWith('https://') ? [] : null,
      },
    },
  }));

  app.use('/api', journalRequetes(journal), express.json({ limit: '100kb' }), routesApi(contexte), routeInconnue);
  if (config.essai) app.use(pageControle(config.relais));
  if (contexte) app.use(referencement(contexte));
  if (dossierSite) app.use(servirSite(dossierSite, contexte));
  app.use(gererErreurs(journal));
  return app;
}
