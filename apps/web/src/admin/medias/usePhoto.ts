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
  /** Le téléphone réduit la photo, une seconde parfois : c'est déjà l'envoi. Sinon « Enregistrer » garderait l'ancienne. */
  const [reduction, setReduction] = useState(false);
  /** Le dernier choix : un autre, ou « Retirer », l'annule. */
  const choix = useRef(0);
  const photo = useRef<Blob>(null);
  const arret = useRef<AbortController>(null);
  useEffect(() => () => { choix.current++; arret.current?.abort(); arret.current = null; }, []);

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
    const moi = ++choix.current;
    setReduction(true);
    let reduite: Blob;
    try {
      reduite = await reduirePhoto(fichier);
    } catch {
      if (moi !== choix.current) return;
      setReduction(false);
      toast({ texte: 'Cette image ne s’ouvre pas', detail: 'Essayez une photo JPG ou PNG.', erreur: true });
      return;
    }
    if (moi !== choix.current) return;
    photo.current = reduite;
    setImage(URL.createObjectURL(reduite));
    const envoye = envoyer();
    setReduction(false);
    await envoye;
  };
  const retirer = () => {
    choix.current++;
    setReduction(false);
    arret.current?.abort();
    setValeur(null);
    setImage(null);
    setEnvoi(null);
  };
  const etat: Envoi = reduction ? { etat: 'envoi', part: 0 } : envoi;
  return { valeur, image, envoi: etat, choisir, retirer, reessayer: () => { void envoyer(); }, prete: etat === null, change: valeur !== depart };
}
export type Photo = ReturnType<typeof usePhoto>;
