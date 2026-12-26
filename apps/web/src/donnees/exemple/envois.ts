/** Les vidéos « envoyées » avec les données d'exemple. Rien ne quitte l'appareil : elles restent en mémoire jusqu'au rechargement. */
const fichiers = new Map<string, Blob>();

const evenement = (v: HTMLVideoElement, nom: string) => new Promise<void>((ok, non) => {
  v.addEventListener(nom, () => ok(), { once: true });
  v.addEventListener('error', () => non(new Error('illisible')), { once: true });
});

export const fichiersEnvoyes = {
  garder(id: string, fichier: Blob) { fichiers.set(id, fichier); },
  /** Ce que dirait Cloudinary : l'adresse, la durée, et une image. */
  async ouvrir(id: string): Promise<{ url: string; affiche: string; duree: number | null; largeur: number; hauteur: number }> {
    const url = URL.createObjectURL(fichiers.get(id)!);
    const v = Object.assign(document.createElement('video'), { muted: true, preload: 'auto', src: url });
    try {
      await evenement(v, 'loadeddata');
      const toile = Object.assign(document.createElement('canvas'), { width: v.videoWidth / 2, height: v.videoHeight / 2 });
      toile.getContext('2d')!.drawImage(v, 0, 0, toile.width, toile.height);
      return { url, affiche: toile.toDataURL('image/jpeg', 0.7), duree: v.duration, largeur: v.videoWidth, hauteur: v.videoHeight };
    } catch {
      return { url: '', affiche: '', duree: null, largeur: 0, hauteur: 0 };
    }
  },
};
