import { classes } from './classes';
import { Icone } from './Icone';

interface Props {
  /** Ce que l'on compte, pour les lecteurs d'écran : « Robe Awa, taille M ». */
  nom: string;
  valeur: number;
  min?: number;
  max?: number;
  onChange: (valeur: number) => void;
  /** Boutons de 52 px, pour l'admin. */
  grand?: boolean;
}

export function Compteur({ nom, valeur, min = 0, max = Infinity, onChange, grand }: Props) {
  const bouton = (pas: -1 | 1) => {
    const bloque = pas < 0 ? valeur <= min : valeur >= max;
    // aria-disabled au lieu de disabled : en bout de course, le focus du clavier reste sur le bouton.
    return (
      <button type="button" aria-label={pas < 0 ? 'Enlever un' : 'Ajouter un'} aria-disabled={bloque || undefined} onClick={() => { if (!bloque) onChange(valeur + pas); }} className={classes('grid place-items-center rounded-full bg-voile', grand ? 'size-[52px]' : 'size-touche', bloque && 'opacity-40')}>
        <Icone nom={pas < 0 ? 'moins' : 'plus'} taille={grand ? 24 : 20} />
      </button>
    );
  };
  return (
    <div role="group" aria-label={nom} className="inline-flex items-center gap-1">
      {bouton(-1)}
      <output aria-live="polite" className={classes('text-center font-bold tabular-nums', grand ? 'min-w-[34px] text-[21px]' : 'min-w-7')}>{valeur}</output>
      {bouton(1)}
    </div>
  );
}
