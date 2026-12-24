import { useEffect, useRef } from 'react';

const economie = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** Vidéo de décor, muette. Elle se télécharge au premier `jouer`, jamais si le téléphone économise les données. */
export function VideoDouce({ src, jouer, className }: { src: string; jouer: boolean; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current!;
    // Un refus du navigateur laisse simplement l'image.
    if (jouer && !economie()) v.play().catch(() => undefined);
    else v.pause();
  }, [jouer, src]);
  return <video ref={video} src={src} muted loop playsInline preload="none" disablePictureInPicture aria-hidden="true" tabIndex={-1} className={className} />;
}
