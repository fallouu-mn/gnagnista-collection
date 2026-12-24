import { useEffect, useRef } from 'react';
import { useRideau } from '../cadre/etatRideau';

const economie = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** Vidéo de décor, muette. Elle se télécharge au premier `jouer`, jamais si le téléphone économise les données. Sous le rideau, elle attend : personne ne la voit. */
export function VideoDouce({ src, jouer, className }: { src: string; jouer: boolean; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const cachee = useRideau((r) => r.etat === 'baisse');
  useEffect(() => {
    const v = video.current!;
    // Un refus du navigateur laisse simplement l'image.
    if (jouer && !cachee && !economie()) v.play().catch(() => undefined);
    else v.pause();
  }, [jouer, cachee, src]);
  return <video ref={video} src={src} muted loop playsInline preload="none" disablePictureInPicture aria-hidden="true" tabIndex={-1} className={className} />;
}
