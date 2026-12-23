import { Router } from 'express';

/** Toutes les routes de l'API. La session B ajoute les siennes ici : une route appelle un service testable. */
export function routesApi(): Router {
  const api = Router();

  // Ne touche pas à la base : l'hébergeur l'appelle souvent, et Neon ne pourrait plus se mettre en veille.
  api.get('/sante', (_req, res) => {
    res.json({ statut: 'ok' });
  });

  return api;
}
