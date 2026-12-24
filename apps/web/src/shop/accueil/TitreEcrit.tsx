import { useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { DEBUT, deuxLignes, lettreSuivante } from './titre';

interface Props {
  phrases: string[];
  /** Demandé par la cliente : la phrase s'affiche en entier. */
  pause: boolean;
  /** Personne ne regarde : l'écriture attend. */
  attend: boolean;
}

/** Le titre s'écrit lettre par lettre et passe d'une phrase à l'autre. La place des lettres est prise d'avance. */
export function TitreEcrit({ phrases, pause, attend }: Props) {
  const reduit = useReducedMotion() ?? false;
  const [ecriture, setEcriture] = useState(DEBUT);
  const fixe = pause || reduit;
  useEffect(() => {
    if (fixe || attend) return;
    const minuterie = setTimeout(() => setEcriture((e) => lettreSuivante(e, phrases)), ecriture.attente);
    return () => clearTimeout(minuterie);
  }, [ecriture, fixe, attend, phrases]);
  const active = reduit ? phrases.length - 1 : ecriture.phrase % phrases.length;
  return (
    <h1 aria-label={`${phrases.join('. ')}.`} className="grid text-[clamp(46px,8vw,116px)] leading-[.98]">
      {phrases.map((phrase, i) => <Phrase key={i} phrase={phrase} lettres={i !== active ? null : fixe ? Infinity : ecriture.lettres} />)}
    </h1>
  );
}

function Phrase({ phrase, lettres }: { phrase: string; /** null : ce n'est pas son tour. */ lettres: number | null }) {
  const lignes = deuxLignes(phrase);
  const premiere = lignes[0]!.length;
  return (
    <span aria-hidden="true" className="col-start-1 row-start-1 flex flex-col items-center gap-x-[.24em] tablette:flex-row tablette:flex-wrap tablette:justify-center">
      {lignes.map((ligne, i) => {
        const n = lettres === null ? 0 : Math.max(0, lettres - (i ? premiere : 0));
        const curseur = lettres !== null && lettres !== Infinity && (i ? lettres > premiere : lettres <= premiere);
        return (
          <span key={i}>
            {ligne.slice(0, n)}
            {curseur && <span className="curseur relative inline-block" />}
            <span className="invisible">{ligne.slice(n)}</span>
          </span>
        );
      })}
    </span>
  );
}
