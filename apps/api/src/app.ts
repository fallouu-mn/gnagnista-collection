import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Config } from './config';
import { gererErreurs, routeInconnue } from './erreurs';
import { type Journal, journalRequetes } from './journal';
import { routesApi } from './routes';
import { servirSite } from './site';

interface Options {
  config: Pick<Config, 'siteUrl'>;
  journal: Journal;
  /** Dossier du site construit. Absent en développement : Vite le sert. */
  dossierSite?: string;
}

export function creerApp({ config, journal, dossierSite }: Options): Express {
  const app = express();
  app.set('trust proxy', 1);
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

  app.use('/api', journalRequetes(journal), express.json({ limit: '100kb' }), routesApi(), routeInconnue);
  if (dossierSite) app.use(servirSite(dossierSite));
  app.use(gererErreurs(journal));
  return app;
}
