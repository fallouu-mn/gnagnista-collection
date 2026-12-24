import type { ErrorRequestHandler, RequestHandler } from 'express';
import { z, ZodError } from 'zod';
import type { ErreurContrat } from '@gnagnista/shared';
import { type Journal, resumeErreur } from './journal';

// Les schémas donnent leurs propres messages ; pour les autres cas, au moins du français.
z.config(z.locales.fr());

/** Erreur prévue, avec un message affichable tel quel. `suite` se place à côté de `erreur` : par exemple { panier }. */
export class ErreurApi extends Error {
  constructor(
    readonly statut: number,
    readonly code: string,
    message: string,
    readonly options: { champs?: Record<string, string>; suite?: Record<string, unknown>; entetes?: Record<string, string> } = {},
  ) {
    super(message);
    this.name = 'ErreurApi';
  }
}

/** Un champ refusé par une règle que Zod ne peut pas vérifier seul, comme une catégorie disparue. */
export const champInvalide = (champ: string, message: string) => new ErreurApi(400, 'CHAMPS_INVALIDES', message, { champs: { [champ]: message } });

export const introuvable = (message = 'Cette page n’existe pas.') => new ErreurApi(404, 'INTROUVABLE', message);

export const routeInconnue: RequestHandler = () => {
  throw introuvable('Cette adresse n’existe pas.');
};

function traduire(erreur: unknown): ErreurApi | null {
  if (erreur instanceof ErreurApi) return erreur;
  if (erreur instanceof ZodError) {
    const champs: Record<string, string> = {};
    for (const i of erreur.issues) champs[i.path.join('.') || 'general'] ??= i.message;
    return new ErreurApi(400, 'CHAMPS_INVALIDES', 'Vérifiez les champs signalés.', { champs });
  }
  // Erreurs de lecture du corps, levées par express.json().
  const type = typeof erreur === 'object' && erreur !== null && 'type' in erreur ? erreur.type : undefined;
  if (type === 'entity.too.large') return new ErreurApi(413, 'TROP_LONG', 'Le contenu envoyé est trop long.');
  if (type === 'entity.parse.failed') return new ErreurApi(400, 'REQUETE_ILLISIBLE', 'La demande est illisible. Rechargez la page, puis réessayez.');
  return null;
}

export function gererErreurs(journal: Journal): ErrorRequestHandler {
  return (erreur, _req, res, suite) => {
    if (res.headersSent) return suite(erreur);
    const connue = traduire(erreur);
    if (!connue) journal.error(resumeErreur(erreur), 'erreur imprévue');
    const e = connue ?? new ErreurApi(500, 'ERREUR_SERVEUR', 'Un problème est survenu de notre côté. Réessayez dans un instant.');
    const corps: ErreurContrat = { erreur: { code: e.code, message: e.message, ...(e.options.champs && { champs: e.options.champs }) } };
    res.status(e.statut).set(e.options.entetes ?? {}).json({ ...e.options.suite, ...corps });
  };
}
