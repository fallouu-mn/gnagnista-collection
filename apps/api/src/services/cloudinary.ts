import { createHash } from 'node:crypto';
import type { SignatureEnvoi } from '@gnagnista/shared';
import type { Contexte } from '../contexte';
import { ErreurApi } from '../erreurs';

export const DOSSIER = 'gnagnista';
const VALIDITE = 10 * 60;
/** Cloudinary accepte une signature pendant une heure après son `timestamp`. */
const VALIDITE_CLOUDINARY = 60 * 60;

/** Règle de Cloudinary : paramètres triés, reliés par « & », suivis du secret, puis SHA-1. */
export function signer(parametres: Record<string, string | number>, secret: string): string {
  const texte = Object.keys(parametres).sort().map((cle) => `${cle}=${parametres[cle]}`).join('&');
  return createHash('sha1').update(texte + secret).digest('hex');
}

/** Le navigateur envoie la photo droit à Cloudinary, avec exactement `folder`, `timestamp`, `api_key` et `signature`. */
export function signerEnvoi({ config, maintenant }: Contexte): SignatureEnvoi {
  if (!config.cloudinary) throw new ErreurApi(503, 'ENVOI_INDISPONIBLE', 'L’envoi de photos n’est pas encore réglé sur le serveur.');
  const { cloudName, apiKey, apiSecret } = config.cloudinary;
  // Daté 50 minutes plus tôt : il ne reste que 10 minutes de validité.
  const timestamp = Math.floor(maintenant().getTime() / 1000) - VALIDITE_CLOUDINARY + VALIDITE;
  return { cloudName, apiKey, timestamp, dossier: DOSSIER, signature: signer({ folder: DOSSIER, timestamp }, apiSecret) };
}

/** Un appel signé. « absente » : Cloudinary ne connaît pas ce fichier. null : pas de réponse utilisable. */
export async function demanderCloudinary<T>({ config, maintenant, reseau }: Contexte, chemin: string, demande: Record<string, string>, delai = 10_000): Promise<T | 'absente' | null> {
  if (!config.cloudinary) return null;
  const { cloudName, apiKey, apiSecret } = config.cloudinary;
  const signes = { ...demande, timestamp: String(Math.floor(maintenant().getTime() / 1000)) };
  const corps = new URLSearchParams({ ...signes, api_key: apiKey, signature: signer(signes, apiSecret) });
  try {
    const r = await reseau(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${chemin}`, { method: 'POST', body: corps, signal: AbortSignal.timeout(delai) });
    if (r.status === 404) return 'absente';
    return r.ok ? (await r.json()) as T : null;
  } catch {
    return null;
  }
}

/** Efface une photo ou une vidéo. Faux si Cloudinary n'a pas confirmé : la tâche réessaiera une heure plus tard. */
export async function effacerMedia(ctx: Contexte, cloudinaryId: string, genre: 'image' | 'video'): Promise<boolean> {
  const lu = await demanderCloudinary<{ result?: string }>(ctx, `${genre}/destroy`, { invalidate: 'true', public_id: cloudinaryId });
  // Déjà effacée lors d'un essai précédent : c'est aussi réussi.
  return lu !== null && lu !== 'absente' && (lu.result === 'ok' || lu.result === 'not found');
}
