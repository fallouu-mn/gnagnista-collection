import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import type { Contexte } from '../contexte';
import { HEURE } from '../dates';
import { adresseMedia } from '../medias';
import { DOSSIER, signer } from './cloudinary';

/**
 * Un seul format, lu partout : ce que le serveur contrôle est exactement ce que la cliente reçoit. La musique part telle quelle : recompressée, elle pèse plus lourd.
 * « v1 » : le navigateur garde le fichier 30 jours, sans le redemander.
 */
const REGLAGES = { '.mp4': 'f_mp4,vc_h264,q_auto/v1', '.mp3': 'v1' };
/** Pour savoir si un fichier existe, une autre adresse : le réseau de Cloudinary peut retenir un « introuvable » un moment. */
const CONTROLE = 'v2';
const ESSAIS = 6;

const fichiers = (dossier: string) => ['/ambiance.mp3', ...readdirSync(join(dossier, 'videos')).filter((f) => f.endsWith('.mp4')).sort().map((f) => `/videos/${f}`)];

async function enLigne({ reseau }: Contexte, adresse: string): Promise<boolean> {
  return (await reseau(adresse, { method: 'HEAD', signal: AbortSignal.timeout(60_000) })).ok;
}

async function deposer({ config, maintenant, reseau }: Contexte, id: string, contenu: Buffer<ArrayBuffer>): Promise<void> {
  const { cloudName, apiKey, apiSecret } = config.cloudinary!;
  const parametres = { overwrite: 'false', public_id: id, timestamp: String(Math.floor(maintenant().getTime() / 1000)) };
  const corps = new FormData();
  corps.set('file', new Blob([contenu]), 'media');
  for (const [cle, valeur] of Object.entries({ ...parametres, api_key: apiKey, signature: signer(parametres, apiSecret) })) corps.set(cle, valeur);
  // Pour Cloudinary, un son est une « vidéo ».
  const r = await reseau(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/video/upload`, { method: 'POST', body: corps, signal: AbortSignal.timeout(120_000) });
  if (!r.ok) throw new Error(`envoi refusé (${r.status})`);
}

/**
 * Les vidéos d'accueil et la musique livrées avec le site partent de Cloudinary : le trafic de Render est compté.
 * Un fichier absent de Cloudinary y est envoyé. En cas d'échec, le site sert le sien.
 */
export async function relierMediasDuSite(ctx: Contexte, dossier: string): Promise<void> {
  if (!ctx.config.cloudinary) return;
  for (const chemin of fichiers(dossier)) {
    try {
      const contenu = await readFile(join(dossier, chemin));
      // L'empreinte est dans le nom : un fichier remplacé dans le site ne garde jamais l'ancienne version.
      const id = `${DOSSIER}/site${chemin.replace(/\.\w+$/, '')}-${createHash('sha256').update(contenu).digest('hex').slice(0, 10)}`;
      const suffixe = extname(chemin) as keyof typeof REGLAGES;
      const adresse = adresseMedia(ctx.config, id, 'video', REGLAGES[suffixe]) + suffixe;
      if (!(await enLigne(ctx, adresseMedia(ctx.config, id, 'video', CONTROLE) + suffixe))) await deposer(ctx, id, contenu);
      // La première fois, Cloudinary prépare la vidéo : quelques secondes.
      for (let essai = 1; !(await enLigne(ctx, adresse)); essai++) {
        if (essai === ESSAIS) throw new Error('fichier pas encore lisible');
        await attendre(2000 * essai);
      }
      ctx.mediasDuSite.set(chemin, adresse);
    } catch (erreur) {
      ctx.mediasDuSite.delete(chemin);
      // Un échec du réseau peut citer l'adresse : seulement le nom de l'erreur, sauf pour les nôtres.
      ctx.journal.warn({ fichier: chemin, raison: erreur instanceof Error && erreur.constructor === Error ? erreur.message : (erreur as Error).name }, 'Cloudinary indisponible : le site sert son propre fichier, nouvel essai dans une heure');
    }
  }
  ctx.journal.info({ parCloudinary: ctx.mediasDuSite.size }, 'vidéos d’accueil et musique vérifiées');
}

/** Au démarrage, puis toutes les heures. Renvoie de quoi arrêter. */
export function suivreMediasDuSite(ctx: Contexte, dossier: string): () => void {
  const tour = () => { relierMediasDuSite(ctx, dossier).catch((e: unknown) => { ctx.journal.error({ nom: (e as Error).name }, 'vidéos d’accueil et musique non vérifiées'); }); };
  tour();
  const minuterie = setInterval(tour, HEURE);
  return () => clearInterval(minuterie);
}
