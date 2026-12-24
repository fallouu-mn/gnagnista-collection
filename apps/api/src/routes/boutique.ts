import { Router } from 'express';
import type { Contexte } from '../contexte';
import { chercherProduits, FiltresSchema, lireAvis, lireCategories, lireProduit } from '../services/catalogue';
import { reglagesPublics } from '../services/reglages';

export function routesBoutique(ctx: Contexte): Router {
  const r = Router();
  // Ce que la vendeuse change doit se voir tout de suite : le navigateur redemande à chaque fois.
  r.use((_req, res, suite) => { res.set('Cache-Control', 'no-cache'); suite(); });

  r.get('/products', async (req, res) => { res.json(await chercherProduits(ctx, FiltresSchema.parse(req.query))); });
  r.get('/products/:slug', async (req, res) => { res.json(await lireProduit(ctx, req.params.slug)); });
  r.get('/categories', async (_req, res) => { res.json({ categories: await lireCategories(ctx) }); });
  r.get('/settings', async (_req, res) => { res.json(await reglagesPublics(ctx)); });
  r.get('/testimonials', async (_req, res) => { res.json({ avis: await lireAvis(ctx) }); });
  return r;
}
