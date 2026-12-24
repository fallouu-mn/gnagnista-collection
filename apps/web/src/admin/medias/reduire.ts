/** Assez pour un zoom net sur téléphone, environ dix fois plus léger que la photo d'origine. */
const COTE_MAX = 1600;
const QUALITE = 0.82;

/** Taille finale : jamais agrandie, proportions gardées. */
export function dimensions(largeur: number, hauteur: number, max = COTE_MAX): { largeur: number; hauteur: number } {
  const k = Math.min(1, max / Math.max(largeur, hauteur));
  return { largeur: Math.max(1, Math.round(largeur * k)), hauteur: Math.max(1, Math.round(hauteur * k)) };
}

const enJpeg = (toile: HTMLCanvasElement) => new Promise<Blob>((ok, non) => { toile.toBlob((b) => (b ? ok(b) : non(new Error('image illisible'))), 'image/jpeg', QUALITE); });

/** Réduit une photo sur l'appareil, avant l'envoi. La position et la date cachées dans la photo ne partent pas. */
export async function reduirePhoto(fichier: Blob): Promise<Blob> {
  const image = await createImageBitmap(fichier, { imageOrientation: 'from-image' });
  const { largeur, hauteur } = dimensions(image.width, image.height);
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  const c = toile.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  // Une image transparente deviendrait noire en JPEG.
  c.fillStyle = '#fff';
  c.fillRect(0, 0, largeur, hauteur);
  c.drawImage(image, 0, 0, largeur, hauteur);
  image.close();
  return enJpeg(toile);
}
