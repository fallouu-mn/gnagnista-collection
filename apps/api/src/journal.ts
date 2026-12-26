import type { RequestHandler } from 'express';
import { pino, type Logger } from 'pino';

export type Journal = Logger;

export const creerJournal = (niveau = 'info'): Journal => pino({ level: niveau, base: null });

/**
 * Une ligne par appel à l'API : méthode, chemin, statut, durée.
 * Jamais l'adresse IP, les en-têtes, le corps, ni ce qui suit « ? » (une recherche peut contenir un nom).
 */
export function journalRequetes(journal: Journal): RequestHandler {
  return (req, res, suite) => {
    const debut = performance.now();
    const chemin = req.originalUrl.split('?', 1)[0];
    // Chaque page ouverte la demande plusieurs fois par minute : elle noierait le reste.
    if (chemin === '/api/version') return suite();
    res.on('finish', () => {
      journal.info({ methode: req.method, chemin, statut: res.statusCode, ms: Math.round(performance.now() - debut) });
    });
    suite();
  };
}

/** Le message d'une erreur de Prisma peut recopier des données (un prénom) : on garde le type, le code et les lignes du code. */
export function resumeErreur(erreur: unknown): { nom: string; code?: string; message?: string; pile?: string[] } {
  if (!(erreur instanceof Error)) return { nom: typeof erreur };
  const code = 'code' in erreur && typeof erreur.code === 'string' ? erreur.code : undefined;
  const sensible = erreur.name.startsWith('Prisma') || erreur.name === 'DriverAdapterError' || code !== undefined;
  return {
    nom: erreur.name,
    ...(code && { code }),
    ...(!sensible && { message: erreur.message }),
    pile: erreur.stack?.split('\n').filter((l) => /^\s+at /.test(l)).slice(0, 8).map((l) => l.trim()),
  };
}
