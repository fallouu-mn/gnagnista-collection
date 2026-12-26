import { Router } from 'express';
import type { Contexte } from './contexte';
import { routesAdmin } from './routes/admin';
import { routesBoutique } from './routes/boutique';
import { suivreVersion } from './version';

/** Toutes les routes de l'API. Une route lit la demande et appelle un service ; la logique est dans src/services. */
export function routesApi(contexte?: Contexte): Router {
  const api = Router();

  // Ne touche pas à la base : l'hébergeur l'appelle souvent, et Neon ne pourrait plus se mettre en veille.
  api.get('/sante', (_req, res) => {
    res.json({ statut: 'ok' });
  });

  if (contexte) {
    // Demandé souvent par chaque page ouverte : ni base, ni ligne de journal (journal.ts).
    api.get('/version', (_req, res) => { res.set('Cache-Control', 'no-store').json({ version: contexte.version.lire() }); });
    api.use(suivreVersion(contexte.version));
    api.use('/admin', routesAdmin(contexte));
    api.use(routesBoutique(contexte));
  }
  return api;
}
