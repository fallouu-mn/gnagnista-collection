import { IconeDouble } from './IconeDouble';

export function BoutonPause({ pause, basculer, quoi }: { pause: boolean; basculer: () => void; /** « les vidéos », « le défilement ». */ quoi: string }) {
  return (
    <button type="button" data-pause onClick={basculer} aria-label={pause ? `Relancer ${quoi}` : `Mettre ${quoi} en pause`} className="grid size-[46px] flex-none place-items-center rounded-full hover:bg-voile">
      <IconeDouble avant="pause" apres="lecture" change={pause} />
    </button>
  );
}
