import { useEffect, useRef, useState } from 'react';
import { toast } from '../../ui';
import { envoyerMedia } from './envoyer';
import { reduirePhoto } from './reduire';

type Envoi = { etat: 'envoi'; part: number } | { etat: 'erreur' } | null;

/** Une seule photo : elle part dès qu'elle est choisie. `valeur` va au serveur, `image` s'affiche. */
export function usePhoto(depart: string | null) {
  const [valeur, setValeur] = useState(depart);
  const [image, setImage] = useState(depart);
  const [envoi, setEnvoi] = useState<Envoi>(null);
  const photo = useRef<Blob>(null);
  const arret = useRef<AbortController>(null);
  useEffect(() => () => { arret.current?.abort(); arret.current = null; }, []);

  const envoyer = async () => {
    if (!photo.current) return;
    arret.current?.abort();
    const { signal } = (arret.current = new AbortController());
    setEnvoi({ etat: 'envoi', part: 0 });
    try {
      const { cloudinaryId } = await envoyerMedia(photo.current, 'image', { signal, progres: (part) => { if (!signal.aborted) setEnvoi({ etat: 'envoi', part }); } });
      if (signal.aborted) return;
      setValeur(cloudinaryId);
      setEnvoi(null);
    } catch {
      if (!signal.aborted) setEnvoi({ etat: 'erreur' });
    }
  };
  const choisir = async (fichier: File) => {
    try {
      photo.current = await reduirePhoto(fichier);
    } catch {
      toast({ texte: 'Cette image ne s’ouvre pas', detail: 'Essayez une photo JPG ou PNG.', erreur: true });
      return;
    }
    setImage(URL.createObjectURL(photo.current));
    await envoyer();
  };
  const retirer = () => {
    arret.current?.abort();
    setValeur(null);
    setImage(null);
    setEnvoi(null);
  };
  return { valeur, image, envoi, choisir, retirer, reessayer: () => { void envoyer(); }, prete: envoi === null, change: valeur !== depart };
}
export type Photo = ReturnType<typeof usePhoto>;
