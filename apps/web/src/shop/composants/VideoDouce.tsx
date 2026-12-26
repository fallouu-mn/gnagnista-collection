import { useEffect, useRef, useState } from 'react';
import { useRideau } from '../cadre/etatRideau';
import { secours } from '../outils';
import { useLecteur } from '../videos/etat';
import { useAnimations } from './animations';

const economie = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
/** Au-delà, une vidéo demandée qui n'avance pas est une image fixe. */
const PATIENCE = 2500;
/** Safari arrête parfois une vidéo qu'il vient d'accepter, quand on défile vite. On la relance seule, quelques fois : au-delà, le téléphone n'en veut pas. */
const RELANCES = 3;

interface Props {
  src: string;
  jouer: boolean;
  /** Ce que fait vraiment la vidéo quand on lui demande de jouer. Fonction stable. */
  dire?: (joue: boolean) => void;
  className?: string;
}

/**
 * Vidéo de décor, muette. Elle se télécharge au premier `jouer`, jamais si le téléphone économise les données, sauf si la cliente la lance elle-même. Elle attend aussi que le rideau soit parti.
 * Refusée par le téléphone, elle laisse voir son image, et repart au retour sur la page ou au premier toucher.
 */
export function VideoDouce({ src, jouer, dire, className }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  /** L'adresse qui a échoué : on passe au fichier du site. */
  const [echec, setEchec] = useState<string>();
  const adresse = echec === src ? secours(src) ?? src : src;
  const derriere = useLecteur((l) => l.ouvert);
  const cachee = useRideau((r) => r.etat !== 'fini') || derriere;
  const demandee = useAnimations((a) => a.demandees);
  useEffect(() => {
    const v = video.current!;
    if (!jouer || cachee) { v.pause(); return; }
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    let relance: ReturnType<typeof setTimeout> | undefined;
    let reste = RELANCES;
    let fini = false;
    const etat = (joue: boolean) => { clearTimeout(minuterie); if (!fini) dire?.(joue); };
    const patienter = () => { clearTimeout(minuterie); minuterie = setTimeout(etat, PATIENCE, false); };
    const lancer = () => {
      if (economie() && !demandee) { etat(false); return; }
      patienter();
      v.play().then(() => etat(true), (e: DOMException) => { if (e.name !== 'AbortError') etat(false); });
    };
    const relancer = (e: Event) => {
      // Le bouton pause décide seul de ce que fait son toucher, et la musique ne touche jamais aux vidéos.
      if (!v.paused || document.hidden || (e.target instanceof Element && e.target.closest('[data-pause], [data-musique]'))) return;
      reste = RELANCES;
      lancer();
    };
    const joue = () => etat(true);
    const arretee = () => {
      if (!v.paused) return;
      etat(false);
      if (reste-- > 0) { clearTimeout(relance); relance = setTimeout(() => { if (v.paused) lancer(); }, 300); }
    };
    v.addEventListener('playing', joue);
    v.addEventListener('waiting', patienter);
    v.addEventListener('pause', arretee);
    for (const quand of ['touchend', 'click', 'keydown', 'visibilitychange']) document.addEventListener(quand, relancer, { passive: true });
    addEventListener('pageshow', relancer);
    lancer();
    return () => {
      fini = true;
      clearTimeout(minuterie);
      clearTimeout(relance);
      v.removeEventListener('playing', joue);
      v.removeEventListener('waiting', patienter);
      v.removeEventListener('pause', arretee);
      for (const quand of ['touchend', 'click', 'keydown', 'visibilitychange']) document.removeEventListener(quand, relancer);
      removeEventListener('pageshow', relancer);
    };
  }, [jouer, cachee, adresse, demandee, dire]);
  return <video ref={video} src={adresse} onError={() => setEchec(src)} muted loop playsInline preload="none" disablePictureInPicture aria-hidden="true" tabIndex={-1} className={`video-douce ${className ?? ''}`} />;
}
