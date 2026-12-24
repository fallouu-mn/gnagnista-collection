import { useState } from 'react';
import { classes, Icone } from '../../ui';

interface Props {
  /** « taille M » */
  nom: string;
  valeur: number;
  max?: number;
  changer: (valeur: number) => void;
}

const ROND = 'grid size-[52px] shrink-0 place-items-center rounded-full bg-voile';

/** − et +, et un nombre qui s'écrit aussi : douze pièces ne demandent pas douze touchers. */
export function Quantite({ nom, valeur, max = 9999, changer }: Props) {
  // Pendant la saisie, le champ peut rester vide.
  const [saisie, setSaisie] = useState<string | null>(null);
  const poser = (n: number) => { setSaisie(null); changer(Math.min(max, Math.max(0, n))); };
  return (
    <div role="group" aria-label={`Stock, ${nom}`} className="flex items-center gap-1.5">
      <button type="button" aria-label={`Retirer une pièce, ${nom}`} aria-disabled={valeur <= 0 || undefined} onClick={() => { if (valeur > 0) poser(valeur - 1); }} className={classes(ROND, valeur <= 0 && 'opacity-40')}><Icone nom="moins" /></button>
      <input
        inputMode="numeric" autoComplete="off" aria-label={`Nombre de pièces, ${nom}`} value={saisie ?? String(valeur)}
        onFocus={(e) => e.target.select()} onBlur={() => setSaisie(null)}
        onChange={(e) => {
          const chiffres = e.target.value.replace(/\D/g, '').slice(0, 4);
          setSaisie(chiffres);
          changer(Math.min(max, Number(chiffres)));
        }}
        className="h-[52px] w-[58px] rounded-champ border-[1.5px] border-noir/25 text-center text-[21px] font-bold tabular-nums"
      />
      <button type="button" aria-label={`Ajouter une pièce, ${nom}`} onClick={() => poser(valeur + 1)} className={ROND}><Icone nom="plus" /></button>
    </div>
  );
}
