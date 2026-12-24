import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import type { Config } from './config';
import type { Contexte } from './contexte';
import { ErreurApi } from './erreurs';
import { DUREE_SESSION, lireSession, type Vendeuse } from './services/connexion';

const NOM = 'gc_session';

const options = (config: Config): CookieOptions => ({
  httpOnly: true, secure: config.production || config.siteUrl.startsWith('https://'), sameSite: 'lax', path: '/api',
});
export const poserCookie = (res: Response, config: Config, jeton: string) => { res.cookie(NOM, jeton, { ...options(config), maxAge: DUREE_SESSION }); };
export const effacerCookie = (res: Response, config: Config) => { res.clearCookie(NOM, options(config)); };

const lireCookie = (req: Request) => req.get('cookie')?.split(';').map((c) => c.trim().split('=')).find(([nom]) => nom === NOM)?.[1];

export const vendeuseDe = (ctx: Contexte, req: Request): Promise<Vendeuse | null> => lireSession(ctx, lireCookie(req));

/** Après `exigerSession`. */
export const vendeuse = (res: Response): Vendeuse => res.locals.vendeuse as Vendeuse;

export const exigerSession = (ctx: Contexte): RequestHandler => async (req, res, suite) => {
  const v = await vendeuseDe(ctx, req);
  if (!v) throw new ErreurApi(401, 'NON_CONNECTEE', 'Connectez-vous pour continuer.');
  res.locals.vendeuse = v;
  suite();
};

/** En développement, le site est sur un autre port que l'API, ou ouvert depuis un téléphone du même réseau. */
const RESEAU_LOCAL = /^(localhost|127\.0\.0\.1|10\.[\d.]+|192\.168\.[\d.]+|172\.(1[6-9]|2\d|3[01])\.[\d.]+)$/;

/** Une écriture ne peut venir que du site lui-même, pas d'une page qui utiliserait la session de la vendeuse à son insu. */
export const exigerOrigine = ({ siteUrl, production }: Config): RequestHandler => (req, _res, suite) => {
  if (req.method === 'GET' || req.method === 'HEAD') return suite();
  const origine = req.get('origin');
  const url = origine && URL.canParse(origine) ? new URL(origine) : null;
  if (url && (url.origin === new URL(siteUrl).origin || url.host === req.get('host') || (!production && RESEAU_LOCAL.test(url.hostname)))) return suite();
  throw new ErreurApi(403, 'ORIGINE_REFUSEE', 'Cette action doit venir de votre espace vendeuse. Rechargez la page, puis réessayez.');
};
