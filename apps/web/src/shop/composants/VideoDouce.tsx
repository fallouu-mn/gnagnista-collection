import { useEffect, useRef, useState } from 'react';
import { useRideau } from '../cadre/etatRideau';
import { secours } from '../outils';

const economie = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** Vidéo de décor, muette. Elle se télécharge au premier `jouer`, jamais si le téléphone économise les données. Elle attend aussi que le rideau soit parti. */
export function VideoDouce({ src, jouer, className }: { src: string; jouer: boolean; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  /** L'adresse qui a échoué : on passe au fichier du site. */
  const [echec, setEchec] = useState<string>();
  const adresse = echec === src ? secours(src) ?? src : src;
  const cachee = useRideau((r) => r.etat !== 'fini');
  useEffect(() => {
    const v = video.current!;
    // Un refus du navigateur laisse simplement l'image.
    if (jouer && !cachee && !economie()) v.play().catch(() => undefined);
    else v.pause();
  }, [jouer, cachee, adresse]);
  return <video ref={video} src={adresse} onError={() => setEchec(src)} muted loop playsInline preload="none" disablePictureInPicture aria-hidden="true" tabIndex={-1} className={className} />;
}
