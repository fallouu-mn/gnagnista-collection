import { dimensions } from './reduire';

/** Une vidéo d'accueil dure 6 à 8 secondes. On laisse un peu de marge, pas plus : elle repart à chaque visite. */
export const DUREE_MAX = 15;
const POIDS_MAX = 60 * 1024 * 1024;

const attendre = (v: HTMLVideoElement, evenement: string) => new Promise<void>((ok, non) => {
  const trop = setTimeout(() => non(new Error('vidéo trop lente à ouvrir')), 15_000);
  v.addEventListener(evenement, () => { clearTimeout(trop); ok(); }, { once: true });
  v.addEventListener('error', () => { clearTimeout(trop); non(new Error('vidéo illisible')); }, { once: true });
});

/** Ce qui empêche de prendre la vidéo, en mots simples. */
export function refusVideo({ duree, poids }: { duree: number; poids: number }): string | null {
  if (duree > DUREE_MAX) return `Cette vidéo dure ${Math.round(duree)} secondes. Coupez-la à 8 secondes dans votre galerie.`;
  if (poids > POIDS_MAX) return `Cette vidéo pèse ${Math.round(poids / 1024 / 1024)} Mo. Choisissez-en une de moins de 60 Mo.`;
  return null;
}

/** Ouvre la vidéo sur l'appareil et en tire une image : elle s'affiche en attendant la vidéo, ou à sa place si la connexion est lente. */
export async function lireVideo(fichier: Blob): Promise<{ duree: number; affiche: Blob }> {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.src = URL.createObjectURL(fichier);
  try {
    await attendre(v, 'loadeddata');
    const arrivee = attendre(v, 'seeked');
    // Pas la toute première image : elle est souvent noire.
    v.currentTime = Math.min(0.5, v.duration / 2);
    await arrivee;
    const { largeur, hauteur } = dimensions(v.videoWidth, v.videoHeight, 1280);
    const toile = document.createElement('canvas');
    toile.width = largeur;
    toile.height = hauteur;
    toile.getContext('2d')!.drawImage(v, 0, 0, largeur, hauteur);
    const affiche = await new Promise<Blob>((ok, non) => { toile.toBlob((b) => (b ? ok(b) : non(new Error('image illisible'))), 'image/jpeg', 0.8); });
    return { duree: v.duration, affiche };
  } finally {
    URL.revokeObjectURL(v.src);
    v.removeAttribute('src');
  }
}
