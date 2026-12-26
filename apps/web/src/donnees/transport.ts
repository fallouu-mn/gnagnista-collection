import type { ErreurContrat, PanierCorrige } from '@gnagnista/shared';
import { noterVersion, prendreRang } from './version';

/** Toute erreur montrable à l'écran : `message` s'affiche tel quel. */
export class ErreurAffichable extends Error {
  constructor(
    message: string,
    readonly code: string,
    /** 0 : la demande n'est pas arrivée au serveur. */
    readonly statut: number,
    readonly champs: Record<string, string> = {},
    /** Présent quand le prix ou le stock a changé (409). */
    readonly panier?: PanierCorrige,
    /** Présent quand on supprime une catégorie pleine (409). */
    readonly nombre?: number,
  ) {
    super(message);
    this.name = 'ErreurAffichable';
  }
}

export const HORS_LIGNE = 'HORS_LIGNE';
const DELAI = 20_000;

interface Options { methode?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; corps?: unknown; jeton?: string; signal?: AbortSignal }

export async function requete<T>(chemin: string, { methode = 'GET', corps, jeton, signal }: Options = {}): Promise<T> {
  const delai = AbortSignal.timeout(DELAI);
  const rang = prendreRang();
  let reponse: Response;
  try {
    reponse = await fetch(`/api${chemin}`, {
      method: methode,
      headers: { ...(corps !== undefined && { 'Content-Type': 'application/json' }), ...(jeton && { 'X-Jeton': jeton }) },
      body: corps === undefined ? undefined : JSON.stringify(corps),
      signal: signal ? AbortSignal.any([signal, delai]) : delai,
    });
  } catch (cause) {
    if (signal?.aborted) throw cause;
    throw new ErreurAffichable('Pas de connexion. Vérifiez votre réseau, puis réessayez.', HORS_LIGNE, 0);
  }
  const version = reponse.headers.get('x-version');
  if (version) noterVersion(version, rang);
  if (reponse.status === 204) return undefined as T;
  const lu: unknown = await reponse.json().catch(() => null);
  if (reponse.ok && lu !== null) return lu as T;
  const e = lu as (ErreurContrat & { panier?: PanierCorrige; nombre?: number }) | null;
  throw new ErreurAffichable(
    e?.erreur?.message ?? 'Un problème est survenu. Réessayez dans un instant.',
    e?.erreur?.code ?? 'ERREUR_SERVEUR', reponse.status, e?.erreur?.champs, e?.panier, e?.nombre,
  );
}

/** { q: 'robe', promo: true, page: undefined } devient "?q=robe&promo=1". */
export function parametres(valeurs: object): string {
  const p = new URLSearchParams();
  for (const [cle, v] of Object.entries(valeurs) as [string, unknown][]) {
    if (v === undefined || v === null || v === '' || v === false) continue;
    p.set(cle, v === true ? '1' : String(v));
  }
  const texte = p.toString();
  return texte ? `?${texte}` : '';
}
