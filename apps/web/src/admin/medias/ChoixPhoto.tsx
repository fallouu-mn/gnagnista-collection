import { classes } from '../../ui';
import { LIEN } from '../composants/Page';
import type { Photo } from './usePhoto';

/** Toucher l'image en choisit une autre. `aide` s'écrit au-dessus, `sous` en dessous. `arche` : la forme de la page À propos. */
export function ChoixPhoto({ label, aide, sous, photo, arche }: { label: string; aide?: string; sous?: string; photo: Photo; arche?: boolean }) {
  const { image, envoi } = photo;
  const part = envoi?.etat === 'envoi' ? Math.round(envoi.part * 100) : 0;
  return (
    <div role="group" aria-label={label}>
      <p className="font-semibold">{label}</p>
      {aide && <p className="mt-1 text-note text-doux">{aide}</p>}
      <div className="mt-2 flex items-end gap-5">
        <label className={classes('relative grid aspect-4/5 w-[150px] shrink-0 cursor-pointer place-items-center overflow-hidden bg-tendre p-2.5 text-center font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-vif', arche && 'rounded-t-full')}>
          {image ? <img src={image} alt={label} className="absolute inset-0 size-full object-cover" /> : 'Choisir une photo'}
          <input
            type="file" accept="image/*" aria-label={image ? 'Changer la photo' : 'Choisir une photo'} className="sr-only"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void photo.choisir(f); }}
          />
          {envoi?.etat === 'envoi' && (
            <span role="progressbar" aria-label="Envoi de la photo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={part} className="absolute inset-x-0 bottom-0 h-2 bg-blanc/80">
              <span className="block h-full origin-left bg-ruban transition-transform duration-200" style={{ transform: `scaleX(${part / 100})` }} />
            </span>
          )}
        </label>
        {image && (
          <div className="grid justify-items-start">
            {envoi?.etat === 'erreur' && <><p role="alert" className="font-medium text-erreur">Photo pas envoyée.</p><button type="button" onClick={photo.reessayer} className={LIEN}>Réessayer</button></>}
            <p aria-hidden="true" className="text-note text-doux">Touchez la photo pour la changer.</p>
            <button type="button" onClick={photo.retirer} className={LIEN}>Retirer la photo</button>
          </div>
        )}
      </div>
      {sous && <p className="mt-2 text-note text-doux">{sous}</p>}
    </div>
  );
}
