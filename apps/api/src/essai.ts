import { type Request, type RequestHandler, Router } from 'express';
import { cleAdresse } from './limites';

/**
 * Pendant l'essai (ESSAI=1), rien n'entre dans Google. robots.txt reste ouvert exprès :
 * si Google ne pouvait pas lire la page, il ne verrait pas cette consigne.
 */
export const horsDeGoogle: RequestHandler = (_req, res, suite) => { res.set('X-Robots-Tag', 'noindex, nofollow'); suite(); };

/** Où se trouve la visiteuse dans X-Forwarded-For, en partant de la fin. Cloudflare, devant Render, donne sa vraie adresse à part. */
function relaisConseille(req: Request): number | null {
  const vraie = req.get('cf-connecting-ip')?.trim();
  const chaine = (req.get('x-forwarded-for') ?? '').split(',').map((a) => a.trim());
  const place = vraie ? chaine.lastIndexOf(vraie) : -1;
  return place < 0 ? null : chaine.length - place;
}

function verdict(req: Request, relais: number): [couleur: string, texte: string] {
  const conseille = relaisConseille(req);
  if (conseille === null) return ['#8a5a00', 'Render ne dit pas l’adresse d’origine : comparez les codes de deux téléphones.'];
  if (conseille === relais) return ['#12703a', 'Bon réglage : le serveur vous reconnaît bien.'];
  return ['#b3123f', `Mauvais réglage. Dans Render, page Environment, ajoutez RELAIS avec la valeur ${conseille}.`];
}

/** Le code est un morceau de l'empreinte qui sert aux limites : ni l'adresse, ni le code ne sont écrits quelque part. */
export function pageControle(relais: number): Router {
  const r = Router();
  r.get('/essai', (req, res) => {
    const code = parseInt(Buffer.from(cleAdresse(req), 'base64url').toString('hex').slice(0, 10), 16).toString(36).toUpperCase().padStart(8, '0').slice(-5);
    const [couleur, texte] = verdict(req, relais);
    res.set('Cache-Control', 'no-store').type('html').send(`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Contrôle de l’essai</title>
<style>body{font:18px/1.5 system-ui,sans-serif;max-width:560px;margin:0 auto;padding:32px 20px;color:#111}#code{font:700 56px/1.2 ui-monospace,monospace;letter-spacing:.08em}#verdict{font-weight:700;color:${couleur}}</style></head>
<body><h1>Contrôle de l’essai</h1><p>Code de votre connexion :</p><p id="code">${code}</p><p id="verdict">${texte}</p>
<ol><li>Rechargez la page trois fois : le code ne doit pas changer.</li><li>Ouvrez-la tout de suite sur un autre téléphone, l’un en Wi-Fi, l’autre en données mobiles : les deux codes doivent être différents.</li></ol>
<p>Deux téléphones sur le même Wi-Fi ont le même code : c’est normal. Le code change quand le site redémarre. Votre adresse n’est ni affichée, ni enregistrée.</p></body></html>`);
  });
  return r;
}
