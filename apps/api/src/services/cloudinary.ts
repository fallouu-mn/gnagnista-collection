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

/** Efface une photo ou une vidéo. Faux si Cloudinary n'a pas confirmé : la tâche réessaiera une heure plus tard. */
export async function effacerMedia({ config, maintenant, reseau }: Contexte, cloudinaryId: string, genre: 'image' | 'video'): Promise<boolean> {
  if (!config.cloudinary) return false;
  const { cloudName, apiKey, apiSecret } = config.cloudinary;
  const parametres = { invalidate: 'true', public_id: cloudinaryId, timestamp: Math.floor(maintenant().getTime() / 1000) };
  const corps = new URLSearchParams({ ...parametres, timestamp: String(parametres.timestamp), api_key: apiKey, signature: signer(parametres, apiSecret) });
  try {
    const r = await reseau(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${genre}/destroy`, { method: 'POST', body: corps, signal: AbortSignal.timeout(10_000) });
    const lu = (await r.json()) as { result?: string };
    // Déjà effacée lors d'un essai précédent : c'est aussi réussi.
    return r.ok && (lu.result === 'ok' || lu.result === 'not found');
  } catch {
    return false;
  }
}
