import { admin } from '../../donnees/admin';
import { ErreurAffichable, HORS_LIGNE } from '../../donnees/transport';

export interface MediaEnvoye { cloudinaryId: string; url: string }
interface Options { signal?: AbortSignal; progres?: (part: number) => void }
type Genre = 'image' | 'video';

const horsLigne = () => new ErreurAffichable('Pas de connexion. L’envoi reprendra au retour du réseau.', HORS_LIGNE, 0);
const refuse = (statut: number) => new ErreurAffichable('L’envoi n’a pas marché. Réessayez.', 'ENVOI_REFUSE', statut);

/** Envoie un fichier et donne son identifiant. Avec les données d'exemple, rien ne quitte l'appareil. */
export const envoyerMedia = (fichier: Blob, genre: Genre = 'image', options: Options = {}): Promise<MediaEnvoye> => (
  import.meta.env.VITE_MOCK === '1' ? envoiExemple(fichier, options) : envoiCloudinary(fichier, genre, options)
);

/** Droit à Cloudinary, avec exactement les champs signés par le serveur : un autre champ rendrait la signature fausse. */
async function envoiCloudinary(fichier: Blob, genre: Genre, { signal, progres }: Options): Promise<MediaEnvoye> {
  const { cloudName, apiKey, timestamp, dossier, signature } = await admin.signerEnvoi();
  signal?.throwIfAborted();
  const corps = new FormData();
  corps.set('file', fichier);
  corps.set('folder', dossier);
  corps.set('timestamp', String(timestamp));
  corps.set('api_key', apiKey);
  corps.set('signature', signature);
  return new Promise((ok, non) => {
    // fetch ne donne pas la progression d'un envoi.
    const x = new XMLHttpRequest();
    x.open('POST', `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${genre}/upload`);
    x.responseType = 'json';
    x.timeout = genre === 'video' ? 300_000 : 90_000;
    x.upload.onprogress = (e) => { if (e.lengthComputable) progres?.(e.loaded / e.total); };
    x.onload = () => {
      const lu = x.response as { public_id?: string; secure_url?: string } | null;
      if (x.status !== 200 || !lu?.public_id || !lu.secure_url) return non(refuse(x.status));
      ok({ cloudinaryId: lu.public_id, url: lu.secure_url.replace('/upload/', '/upload/f_auto,q_auto/') });
    };
    x.onerror = x.ontimeout = () => non(horsLigne());
    x.onabort = () => non(signal?.reason as Error);
    signal?.addEventListener('abort', () => x.abort(), { once: true });
    x.send(corps);
  });
}

/** L'image reste dans la mémoire de la page : elle disparaît donc au rechargement. */
async function envoiExemple(fichier: Blob, { signal, progres }: Options): Promise<MediaEnvoye> {
  for (let part = 0; part <= 1; part += 0.25) {
    await new Promise((ok) => setTimeout(ok, 80));
    signal?.throwIfAborted();
    if (!navigator.onLine) throw horsLigne();
    progres?.(part);
  }
  const url = URL.createObjectURL(fichier);
  return { cloudinaryId: url, url };
}
