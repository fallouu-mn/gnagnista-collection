import type { Accueil } from '@gnagnista/shared';
import { useEffect, useRef, useState } from 'react';
import { toast } from '../../ui';
import { envoyerMedia } from '../medias/envoyer';
import { lireVideo, refusVideo } from '../medias/video';

export const VIDEOS_MAX = 3;
/** `id` et `affiche` partent au serveur ; `image` s'affiche ici. */
export interface VideoSaisie { cle: string; id: string | null; affiche: string; image: string; lien: string | null }
export type EnvoiVideo = { etat: 'envoi'; part: number } | { etat: 'erreur' };

/** Les vidéos de l'accueil : chacune part dès qu'elle est choisie, avec son image d'attente. */
export function useVideos(depart: Accueil['videos']) {
  const [videos, setVideos] = useState<VideoSaisie[]>(() => depart.map((v) => ({ ...v, cle: v.id, image: v.affiche })));
  const [envois, setEnvois] = useState<Record<string, EnvoiVideo>>({});
  const [ouvre, setOuvre] = useState(false);
  const fichiers = useRef(new Map<string, { video: Blob; affiche: Blob }>());
  const arrets = useRef(new Map<string, AbortController>());
  useEffect(() => { const tous = arrets.current; return () => { for (const a of tous.values()) a.abort(); }; }, []);

  const noter = (cle: string, e: EnvoiVideo | null) => setEnvois(({ [cle]: _avant, ...reste }) => (e ? { ...reste, [cle]: e } : reste));
  const changer = (cle: string, m: Partial<VideoSaisie>) => setVideos((l) => l.map((v) => (v.cle === cle ? { ...v, ...m } : v)));

  const envoyer = async (cle: string) => {
    const f = fichiers.current.get(cle);
    if (!f) return;
    const arret = new AbortController();
    const { signal } = arret;
    arrets.current.set(cle, arret);
    noter(cle, { etat: 'envoi', part: 0 });
    try {
      const affiche = await envoyerMedia(f.affiche, 'image', { signal });
      const video = await envoyerMedia(f.video, 'video', { signal, progres: (part) => { if (!signal.aborted) noter(cle, { etat: 'envoi', part }); } });
      signal.throwIfAborted();
      changer(cle, { id: video.cloudinaryId, affiche: affiche.cloudinaryId });
      noter(cle, null);
    } catch {
      if (!signal.aborted) noter(cle, { etat: 'erreur' });
    }
  };
  const ajouter = async (video: File) => {
    setOuvre(true);
    try {
      const { duree, affiche } = await lireVideo(video);
      const refus = refusVideo({ duree, poids: video.size });
      if (refus) { toast({ texte: refus, erreur: true }); return; }
      const cle = crypto.randomUUID();
      fichiers.current.set(cle, { video, affiche });
      setVideos((l) => [...l, { cle, id: null, affiche: '', image: URL.createObjectURL(affiche), lien: null }]);
      void envoyer(cle);
    } catch {
      toast({ texte: 'Cette vidéo ne s’ouvre pas', detail: 'Essayez une vidéo MP4.', erreur: true });
    } finally {
      setOuvre(false);
    }
  };
  const retirer = (cle: string) => {
    const place = videos.findIndex((v) => v.cle === cle);
    const video = videos[place]!;
    arrets.current.get(cle)?.abort();
    noter(cle, null);
    setVideos((l) => l.filter((v) => v.cle !== cle));
    toast({
      texte: 'Vidéo retirée', detail: 'Touchez Enregistrer pour la retirer du site', image: video.image || undefined,
      annuler: () => {
        setVideos((l) => (l.some((v) => v.cle === cle) ? l : [...l.slice(0, place), video, ...l.slice(place)].slice(0, VIDEOS_MAX)));
        if (video.id === null) void envoyer(cle);
      },
    });
  };
  const monter = (i: number) => setVideos((l) => { const n = [...l]; n.splice(i - 1, 0, ...n.splice(i, 1)); return n; });
  return {
    videos, envois, ouvre, ajouter, retirer, monter, reessayer: (cle: string) => { void envoyer(cle); }, lier: (cle: string, lien: string | null) => changer(cle, { lien }),
    enEnvoi: ouvre || Object.values(envois).some((e) => e.etat === 'envoi'), enErreur: Object.values(envois).some((e) => e.etat === 'erreur'),
  };
}
