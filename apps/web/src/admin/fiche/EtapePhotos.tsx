import { Reorder, useDragControls } from 'motion/react';
import type { ChangeEvent } from 'react';
import { Icone } from '../../ui';
import { IconeAdmin } from '../composants/IconeAdmin';
import { MessageErreur } from '../composants/MessageErreur';
import { type PhotoFiche, PHOTOS_MAX } from './modele';
import type { Envoi, Photos } from './usePhotos';

interface Props { photos: PhotoFiche[]; envoi: Photos; ordonner: (cles: string[]) => void; erreur?: string }

export function EtapePhotos({ photos, envoi, ordonner, erreur }: Props) {
  const choisir = (e: ChangeEvent<HTMLInputElement>) => {
    const fichiers = [...(e.target.files ?? [])];
    // Vidé : choisir deux fois la même photo marche aussi.
    e.target.value = '';
    if (fichiers.length) void envoi.ajouter(fichiers);
  };
  return (
    <section aria-label="Photos">
      <h2 className="mt-7 mb-3 text-[26px]">Les photos</h2>
      <p className="bg-voile px-4 py-3.5 text-[15px]">Prenez la tenue entière, en lumière du jour. La première photo sert de couverture.</p>
      <div className="mt-3.5 grid grid-cols-3 gap-2 tablette:grid-cols-4">
        <Reorder.Group as="div" axis="xy" values={photos.map((p) => p.cle)} onReorder={ordonner} className="contents">
          {photos.map((p, i) => <Tuile key={p.cle} p={p} rang={i + 1} nombre={photos.length} image={envoi.voir(p)} envoi={envoi.envois[p.cle]} retirer={() => envoi.retirer(p.cle)} reessayer={() => envoi.reessayer(p.cle)} />)}
        </Reorder.Group>
        {photos.length < PHOTOS_MAX && (
          <label className="relative grid aspect-3/4 cursor-pointer place-content-center place-items-center border-2 border-dashed border-ruban bg-voile p-2 text-center font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-vif">
            <span aria-hidden="true" className="font-titre text-[44px] leading-none font-normal text-vif">+</span>
            {photos.length ? 'Ajouter une photo' : 'Ajouter des photos'}
            <input type="file" accept="image/*" multiple onChange={choisir} className="sr-only" />
          </label>
        )}
      </div>
      {photos.length > 1 && <p className="mt-3 text-note text-doux">Pour changer l’ordre, faites glisser une photo par ses points.</p>}
      <MessageErreur>{erreur}</MessageErreur>
    </section>
  );
}

const ROND = 'absolute grid size-touche place-items-center rounded-full bg-blanc';

function Tuile({ p, rang, nombre, image, envoi, retirer, reessayer }: { p: PhotoFiche; rang: number; nombre: number; image: string; envoi: Envoi | undefined; retirer: () => void; reessayer: () => void }) {
  const glisser = useDragControls();
  const part = envoi?.etat === 'envoi' ? Math.round(envoi.part * 100) : 0;
  return (
    // Au clavier : Espace saisit la photo, les flèches la déplacent, Espace la pose.
    <Reorder.Item as="div" value={p.cle} dragListener={false} dragControls={glisser} role="group" aria-label={`Photo ${rang}${rang === 1 ? ', couverture' : ''}`} whileDrag={{ scale: 1.05 }} className="relative aspect-3/4 bg-voile focus-visible:-outline-offset-3">
      {image && <img src={image} alt={`Photo ${rang}`} draggable={false} className="size-full object-cover" />}
      {envoi?.etat === 'erreur' && (
        <button type="button" onClick={reessayer} className="absolute inset-0 grid place-items-center bg-noir/62 pt-9 text-note font-semibold text-blanc">
          <span>Pas envoyée.<span className="block underline underline-offset-4">Réessayer</span></span>
        </button>
      )}
      {envoi && envoi.etat !== 'erreur' && (
        <span role="progressbar" aria-label={`Envoi de la photo ${rang}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={part} className="absolute inset-x-0 bottom-0 h-2 bg-blanc/80">
          <span className="block h-full origin-left bg-ruban transition-transform duration-200" style={{ transform: `scaleX(${part / 100})` }} />
        </span>
      )}
      <button type="button" aria-label={`Retirer la photo ${rang}`} onClick={retirer} className={`${ROND} top-1.5 right-1.5`}><Icone nom="fermer" taille={18} /></button>
      {nombre > 1 && envoi?.etat !== 'erreur' && (
        <span aria-hidden="true" onPointerDown={(e) => { e.preventDefault(); glisser.start(e); }} className={`${ROND} bottom-3 left-1.5 cursor-grab touch-none`}><IconeAdmin nom="deplacer" epaisseur={3} /></span>
      )}
    </Reorder.Item>
  );
}
