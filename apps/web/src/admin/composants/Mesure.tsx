import type { ReactNode } from 'react';

/** Une longueur par ligne, toutes sur la même échelle, avec le nombre écrit. `texte` remplace ce nombre. */
export function Mesure({ nom, n, sur, texte = n }: { nom: ReactNode; n: number; sur: number; texte?: ReactNode }) {
  return (
    <div className="my-3.5">
      <p className="flex justify-between gap-3"><span>{nom}</span><b className="tabular-nums">{texte}</b></p>
      <div aria-hidden="true" className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-voile"><span className="block h-full bg-ruban" style={{ width: `${Math.min(100, (n / Math.max(1, sur)) * 100)}%` }} /></div>
    </div>
  );
}
