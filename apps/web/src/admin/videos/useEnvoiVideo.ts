import { refusDuree, refusPoids, type VideoAdmin } from '@gnagnista/shared';
import { useEffect, useRef, useState } from 'react';
import { admin } from '../../donnees/admin';
import { ErreurAffichable } from '../../donnees/transport';
import { toast } from '../../ui';
import { messageErreur } from '../donnees';
import { lireDuree } from '../medias/video';
import { creerEnvoi, poster } from './envoi';

export type EtatEnvoi =
  | { etat: 'choix' | 'lecture' | 'verification' }
  | { etat: 'envoi'; part: number; coupe: boolean }
  /** « Réessayer » reprend où l'envoi s'est arrêté. */
  | { etat: 'echec'; message: string }
  /** Cette vidéo ne passera pas : il faut en choisir une autre. */
  | { etat: 'refus'; message: string }
  | { etat: 'arrivee'; video: VideoAdmin };

const refuse = (e: unknown) => e instanceof ErreurAffichable && (e.code === 'VIDEO_REFUSEE' || e.code === 'INTROUVABLE');
const absente = (e: unknown) => e instanceof ErreurAffichable && e.code === 'VIDEO_ABSENTE';

/** Une vidéo choisie sur le téléphone : durée et poids vérifiés ici, puis envoi en morceaux, puis vérification par le serveur. */
export function useEnvoiVideo() {
  const [etat, setEtat] = useState<EtatEnvoi>({ etat: 'choix' });
  const [apercu, setApercu] = useState<string | null>(null);
  const envoi = useRef<ReturnType<typeof creerEnvoi> | null>(null);
  const arret = useRef<AbortController | null>(null);
  useEffect(() => () => {
    if (!arret.current) return;
    arret.current.abort();
    toast({ texte: 'Envoi arrêté', detail: 'La vidéo n’est pas ajoutée' });
  }, []);
  useEffect(() => (apercu ? () => URL.revokeObjectURL(apercu) : undefined), [apercu]);

  const envoyer = async () => {
    const e = envoi.current;
    if (!e || arret.current) return;
    const a = new AbortController();
    arret.current = a;
    try {
      try {
        await e.lancer(a.signal, ({ part, coupe }) => { if (!a.signal.aborted) setEtat({ etat: 'envoi', part, coupe }); });
      } catch (raison) {
        // Refusé alors que tout était peut-être arrivé, avec une réponse perdue en route : le serveur le sait.
        const connue = raison instanceof ErreurAffichable && raison.code === 'ENVOI_REFUSE' ? e.id() : undefined;
        if (!connue) throw raison;
      }
      a.signal.throwIfAborted();
      // Tout est parti : quitter l'écran maintenant ne perd plus rien, la vidéo sera dans la liste.
      arret.current = null;
      setEtat({ etat: 'verification' });
      const video = await admin.videoRecue(e.id()!);
      if (!a.signal.aborted) setEtat({ etat: 'arrivee', video });
    } catch (raison) {
      if (a.signal.aborted) return;
      if (absente(raison)) e.recommencer();
      setEtat({ etat: refuse(raison) ? 'refus' : 'echec', message: messageErreur(raison) });
    } finally {
      if (!a.signal.aborted) arret.current = null;
    }
  };

  const choisir = async (fichier: File) => {
    setApercu(null);
    setEtat({ etat: 'lecture' });
    const duree = await lireDuree(fichier);
    // Illisible ici : le serveur vérifiera après l'envoi, avec le même message.
    const message = (duree === null ? null : refusDuree(duree)) ?? refusPoids(fichier.size);
    if (message) return setEtat({ etat: 'refus', message });
    setApercu(URL.createObjectURL(fichier));
    envoi.current = creerEnvoi(fichier, { preparer: (id) => admin.preparerVideo(id), poster });
    setEtat({ etat: 'envoi', part: 0, coupe: false });
    await envoyer();
  };
  return { etat, apercu, choisir, reessayer: () => { void envoyer(); } };
}
