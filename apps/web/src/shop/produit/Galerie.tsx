import type { Photo } from '@gnagnista/shared';
import { useRef, useState } from 'react';
import { BoutonIcone, classes } from '../../ui';

/** On glisse d'une photo à l'autre, on touche pour la voir en grand. */
export function Galerie({ photos, nom }: { photos: Photo[]; nom: string }) {
  const rail = useRef<HTMLDivElement>(null);
  const [courante, setCourante] = useState(0);
  const [grande, setGrande] = useState<Photo | null>(null);
  const aller = (i: number) => rail.current?.scrollTo({ left: i * rail.current.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  const plusieurs = photos.length > 1;
  return (
    <div data-galerie className="relative h-[58svh] bg-voile min-[861px]:h-full">
      <div
        ref={rail} tabIndex={plusieurs ? 0 : undefined} role="group" aria-label={`Photos : ${nom}`}
        onScroll={(e) => setCourante(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex h-full snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain focus-visible:-outline-offset-3"
      >
        {photos.map((p, i) => (
          <button key={p.url} type="button" tabIndex={i === courante ? 0 : -1} aria-label={`Agrandir la photo ${i + 1} sur ${photos.length}`} onClick={() => setGrande(p)} className="relative h-full flex-[0_0_100%] cursor-zoom-in snap-start focus-visible:-outline-offset-3">
            {/* Le cadre part du haut de la photo : la tête n'est jamais coupée. */}
            <img data-photo-fiche={i === 0 ? '' : undefined} src={p.url} alt={p.alt} loading={i === 0 ? 'eager' : 'lazy'} width="720" height="960" className="size-full object-cover object-top" />
          </button>
        ))}
      </div>
      {plusieurs && (
        <>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center gap-2">
            {photos.map((p, i) => <span key={p.url} className={classes('h-1 w-9 rounded-sm transition-colors duration-300', i === courante ? 'bg-vif' : 'bg-blanc/80')} />)}
          </div>
          <BoutonIcone icone="retour" nom="Photo précédente" disabled={courante === 0} onClick={() => aller(courante - 1)} className="absolute top-1/2 left-3 -mt-6 hidden bg-blanc disabled:invisible min-[861px]:grid" />
          <BoutonIcone icone="retour" nom="Photo suivante" disabled={courante === photos.length - 1} onClick={() => aller(courante + 1)} className="absolute top-1/2 right-3 -mt-6 hidden rotate-180 bg-blanc disabled:invisible min-[861px]:grid" />
        </>
      )}
      {grande && <EnGrand photo={grande} fermer={() => setGrande(null)} />}
    </div>
  );
}

/** Plein écran. Toucher la photo zoome à cet endroit ; on se déplace ensuite avec le doigt. */
function EnGrand({ photo, fermer }: { photo: Photo; fermer: () => void }) {
  const [zoom, setZoom] = useState(false);
  const cadre = useRef<HTMLDivElement>(null);
  const zoomer = (x: number, y: number) => {
    const c = cadre.current!;
    setZoom(!zoom);
    if (!zoom) requestAnimationFrame(() => c.scrollTo({ left: x * c.scrollWidth - c.clientWidth / 2, top: y * c.scrollHeight - c.clientHeight / 2 }));
  };
  return (
    // showModal rend le reste inactif, ferme avec Échap et rend le focus.
    <dialog ref={(d) => { if (d && !d.open) d.showModal(); }} onClose={fermer} aria-label={photo.alt || 'Photo en grand'} className="m-0 h-dvh max-h-none w-screen max-w-none bg-blanc p-0">
      <div ref={cadre} className={classes('grid size-full overflow-auto overscroll-contain', !zoom && 'place-items-center')}>
        <button type="button" aria-label={zoom ? 'Dézoomer' : 'Zoomer'} onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); zoomer((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); }} className={classes(zoom ? 'w-[230%] cursor-zoom-out tablette:w-[150%]' : 'size-full cursor-zoom-in')}>
          <img src={photo.url} alt={photo.alt} className={zoom ? 'h-auto w-full max-w-none' : 'size-full object-contain'} />
        </button>
      </div>
      <form method="dialog"><BoutonIcone type="submit" icone="fermer" nom="Fermer la photo" className="fixed top-3.5 right-3.5 bg-blanc" /></form>
    </dialog>
  );
}
