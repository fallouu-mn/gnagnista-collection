import { Router } from 'express';
import { EvenementsSchema, NouvelleCommandeSchema } from '@gnagnista/shared';
import type { Contexte } from '../contexte';
import { cleAdresse, cleAppareil } from '../limites';
import { chercherProduits, FiltresSchema, lireADeux, lireAvis, lireCategories, lireProduit } from '../services/catalogue';
import { abandonner, capturer, confirmerEnvoi, creerCommande, suivreCommande } from '../services/commandes';
import { reglagesPublics } from '../services/reglages';
import { lireVideos, noterVue } from '../services/videos';
import { estRobot, recevoirEvenements } from '../services/visites';
import { vendeuseDe } from '../session';

export function routesBoutique(ctx: Contexte): Router {
  const r = Router();
  // Ce que la vendeuse change doit se voir tout de suite : le navigateur redemande à chaque fois.
  r.use((_req, res, suite) => { res.set('Cache-Control', 'no-cache'); suite(); });

  r.get('/products', async (req, res) => { res.json(await chercherProduits(ctx, FiltresSchema.parse(req.query))); });
  r.get('/products/:slug', async (req, res) => { res.json(await lireProduit(ctx, req.params.slug)); });
  r.get('/categories', async (_req, res) => { res.json({ categories: await lireCategories(ctx) }); });
  r.get('/settings', async (_req, res) => { res.json(await reglagesPublics(ctx)); });
  r.get('/duos', async (_req, res) => { res.json(await lireADeux(ctx)); });
  r.get('/videos', async (_req, res) => { res.json(await lireVideos(ctx)); });
  r.post('/videos/:id/vue', async (req, res) => {
    if (!estRobot(req.get('user-agent'))) {
      ctx.limites.evenements.prendre(cleAdresse(req));
      if (!(await vendeuseDe(ctx, req))) await noterVue(ctx, req.params.id);
    }
    res.status(204).end();
  });
  r.get('/testimonials', async (_req, res) => { res.json({ avis: await lireAvis(ctx) }); });

  // Une commande ne se garde dans aucun cache.
  r.use('/orders', (_req, res, suite) => { res.set('Cache-Control', 'no-store'); suite(); });
  r.post('/orders', async (req, res) => {
    const corps = NouvelleCommandeSchema.parse(req.body);
    const { commande, commandeAdresse } = ctx.limites;
    commandeAdresse.prendre(cleAdresse(req));
    commande.prendre(cleAppareil(req));
    try {
      res.status(201).json(await creerCommande(ctx, corps));
    } catch (erreur) {
      // Seules les commandes vraiment créées comptent.
      commande.rendre(cleAppareil(req));
      commandeAdresse.rendre(cleAdresse(req));
      throw erreur;
    }
  });
  r.get('/orders/:reference', async (req, res) => { res.json(await suivreCommande(ctx, req.params.reference, req.get('x-jeton'))); });
  r.post('/orders/:reference/capture', async (req, res) => { res.json(await capturer(ctx, req.params.reference, req.get('x-jeton'))); });
  r.post('/orders/:reference/envoye', async (req, res) => { await confirmerEnvoi(ctx, req.params.reference, req.get('x-jeton')); res.status(204).end(); });
  r.post('/orders/:reference/abandon', async (req, res) => { await abandonner(ctx, req.params.reference, req.get('x-jeton')); res.status(204).end(); });

  r.post('/events', async (req, res) => {
    const navigateur = req.get('user-agent');
    if (!estRobot(navigateur)) {
      ctx.limites.evenements.prendre(cleAdresse(req));
      const envoi = EvenementsSchema.parse(req.body);
      // La vendeuse qui regarde sa boutique n'est pas une visiteuse.
      if (!(await vendeuseDe(ctx, req))) await recevoirEvenements(ctx, envoi, navigateur!);
    }
    res.status(204).end();
  });
  return r;
}
