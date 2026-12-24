import { IconeAdmin } from './IconeAdmin';

/** Toujours en dernier dans un écran. Pas de confirmation : le toast propose « Annuler ». */
export function BoutonSupprimer({ children, onClick, enCours }: { children: string; onClick: () => void; enCours?: boolean }) {
  return (
    <button type="button" aria-disabled={enCours || undefined} onClick={() => { if (!enCours) onClick(); }} className="mt-3.5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full font-semibold text-erreur hover:bg-voile">
      <IconeAdmin nom="corbeille" />
      {children}
    </button>
  );
}
