import type { Contexte } from './contexte';

type Genre = 'image' | 'video';
type AvecCloudinary = Pick<Contexte['config'], 'cloudinary'>;

const racine = (cloud: string) => `https://res.cloudinary.com/${encodeURIComponent(cloud)}/`;
/** Un fichier du site : « /photos/awa1.jpg ». « //ailleurs.com » n'en est pas un. */
export const fichierDuSite = (id: string) => /^\/(?!\/)/.test(id);

/** Adresse d'un média. Un fichier du site reste tel quel ; sinon, c'est un identifiant Cloudinary. */
export function adresseMedia({ cloudinary }: AvecCloudinary, id: string, genre: Genre = 'image', reglage = 'f_auto,q_auto'): string {
  if (fichierDuSite(id)) return id;
  return `${racine(cloudinary?.cloudName ?? 'demo')}${genre}/upload/${reglage}/${id.split('/').map(encodeURIComponent).join('/')}`;
}
