import { Router } from 'express';
import { ConnexionSchema } from '@gnagnista/shared';
import type { Contexte } from '../contexte';
import { cleAdresse } from '../limites';
import { fermerSession, ouvrirSession } from '../services/connexion';
import { effacerCookie, exigerOrigine, exigerSession, poserCookie, vendeuse } from '../session';

export function routesAdmin(ctx: Contexte): Router {
  const r = Router();
  r.use((_req, res, suite) => { res.set('Cache-Control', 'no-store'); suite(); });

  r.post('/login', exigerOrigine(ctx.config), async (req, res) => {
    const { email, jeton } = await ouvrirSession(ctx, ConnexionSchema.parse(req.body), cleAdresse(req));
    poserCookie(res, ctx.config, jeton);
    res.json({ email });
  });

  // Tout ce qui suit exige la session, même une adresse qui n'existe pas.
  r.use(exigerSession(ctx), exigerOrigine(ctx.config));

  r.post('/logout', async (_req, res) => {
    await fermerSession(ctx, vendeuse(res));
    effacerCookie(res, ctx.config);
    res.status(204).end();
  });
  r.get('/moi', (_req, res) => { res.json({ email: vendeuse(res).email }); });
  return r;
}
