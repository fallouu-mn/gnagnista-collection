import type { EnvoiVideo } from '@gnagnista/shared';
import { fichiersEnvoyes } from '../../donnees/exemple/envois';
import { ErreurAffichable, HORS_LIGNE } from '../../donnees/transport';

/** Cloudinary veut au moins 5 Mo par morceau, sauf le dernier. */
export const MORCEAU = 6_000_000;
/** Après une coupure, avant chaque nouvel essai. Le retour du réseau écourte l'attente. */
const ATTENTES = [1_000, 3_000, 8_000, 20_000, 40_000];
/** Une signature vaut une heure. On en redemande une avant. */
const SIGNATURE = 45 * 60_000;

export interface Morceau {
  envoi: EnvoiVideo;
  /** Le même pour tous les morceaux d'un fichier. */
  lot: string;
  fichier: Blob;
  debut: number;
  fin: number;
  signal: AbortSignal;
  /** Octets partis de ce morceau. */
  progres: (octets: number) => void;
}
export interface Moyens {
  preparer: (id?: string) => Promise<EnvoiVideo>;
  poster: (m: Morceau) => Promise<void>;
  patienter?: (ms: number, signal: AbortSignal) => Promise<void>;
  maintenant?: () => number;
}

const coupure = (e: unknown) => e instanceof ErreurAffichable && (e.statut === 0 || e.statut === 429 || e.statut >= 500);

/** Envoie un fichier en morceaux. `lancer` se rappelle après un échec : il reprend au dernier morceau arrivé, pas au début. */
export function creerEnvoi(fichier: Blob, { preparer, poster, patienter = attendreReseau, maintenant = Date.now }: Moyens) {
  let envoi: EnvoiVideo | undefined;
  let signeLe = 0;
  let fait = 0;
  let essaiDuLot = 0;
  const signer = async () => {
    if (envoi && maintenant() - signeLe < SIGNATURE) return envoi;
    envoi = await preparer(envoi?.id);
    signeLe = maintenant();
    return envoi;
  };
  /** Repart du premier morceau, dans un nouveau lot. */
  const recommencer = () => { fait = 0; essaiDuLot += 1; };
  return {
    id: () => envoi?.id,
    recommencer,
    async lancer(signal: AbortSignal, dire: (e: { part: number; coupe: boolean }) => void): Promise<string> {
      while (fait < fichier.size) {
        const debut = fait;
        const fin = Math.min(fichier.size, debut + MORCEAU);
        for (let essai = 0; ; essai++) {
          try {
            const e = await signer();
            signal.throwIfAborted();
            dire({ part: debut / fichier.size, coupe: false });
            await poster({ envoi: e, lot: `${e.id}-${essaiDuLot}`, fichier, debut, fin, signal, progres: (octets) => dire({ part: Math.min(fin, debut + octets) / fichier.size, coupe: false }) });
            break;
          } catch (e) {
            signal.throwIfAborted();
            const attente = ATTENTES[essai];
            if (!coupure(e) || attente === undefined) {
              // Refusé : ce lot est perdu. Une coupure, elle, garde ce qui est arrivé.
              if (!coupure(e)) recommencer();
              throw e;
            }
            dire({ part: debut / fichier.size, coupe: true });
            await patienter(attente, signal);
          }
        }
        fait = fin;
      }
      return envoi!.id;
    },
  };
}

/** Hors ligne, on attend le retour du réseau, une minute au plus. */
function attendreReseau(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((ok, non) => {
    const finir = (faire: () => void) => () => { clearTimeout(delai); removeEventListener('online', revenu); signal.removeEventListener('abort', arrete); faire(); };
    const revenu = finir(ok);
    const arrete = finir(() => non(signal.reason as Error));
    const delai = setTimeout(revenu, navigator.onLine ? ms : 60_000);
    addEventListener('online', revenu);
    signal.addEventListener('abort', arrete);
  });
}

const sansReseau = () => new ErreurAffichable('La connexion a coupé.', HORS_LIGNE, 0);

/** Droit à Cloudinary, avec exactement les champs signés par le serveur : un autre champ rendrait la signature fausse. */
function posterCloudinary({ envoi, lot, fichier, debut, fin, signal, progres }: Morceau): Promise<void> {
  const corps = new FormData();
  corps.set('public_id', envoi.publicId);
  corps.set('overwrite', 'false');
  corps.set('timestamp', String(envoi.timestamp));
  corps.set('api_key', envoi.apiKey);
  corps.set('signature', envoi.signature);
  corps.set('file', fichier.slice(debut, fin), 'video');
  return new Promise((ok, non) => {
    // fetch ne donne pas la progression d'un envoi.
    const x = new XMLHttpRequest();
    const arreter = () => x.abort();
    x.open('POST', `https://api.cloudinary.com/v1_1/${encodeURIComponent(envoi.cloudName)}/video/upload`);
    x.setRequestHeader('X-Unique-Upload-Id', lot);
    x.setRequestHeader('Content-Range', `bytes ${debut}-${fin - 1}/${fichier.size}`);
    x.timeout = 300_000;
    x.upload.onprogress = (e) => progres(e.loaded);
    x.onload = () => (x.status === 200 ? ok() : non(new ErreurAffichable('L’envoi n’a pas marché.', 'ENVOI_REFUSE', x.status || 500)));
    x.onerror = x.ontimeout = () => non(sansReseau());
    x.onabort = () => non(signal.reason as Error);
    x.onloadend = () => signal.removeEventListener('abort', arreter);
    signal.addEventListener('abort', arreter);
    x.send(corps);
  });
}

/** Avec les données d'exemple, rien ne quitte l'appareil. */
async function posterExemple({ envoi, fichier, debut, fin, signal, progres }: Morceau): Promise<void> {
  for (let part = 0.25; part <= 1; part += 0.25) {
    await new Promise((ok) => setTimeout(ok, 120));
    signal.throwIfAborted();
    if (!navigator.onLine) throw sansReseau();
    progres((fin - debut) * part);
  }
  fichiersEnvoyes.garder(envoi.id, fichier);
}

export const poster = import.meta.env.VITE_MOCK === '1' ? posterExemple : posterCloudinary;
