import type { ReactNode } from 'react';

/** Allumé ou éteint. Toute la ligne se touche. */
export function Interrupteur({ actif, changer, children }: { actif: boolean; changer: (actif: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-touche cursor-pointer items-center justify-between gap-4 font-semibold">
      {children}
      <input type="checkbox" role="switch" checked={actif} onChange={(e) => changer(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true" className="relative h-8 w-14 shrink-0 rounded-full border-[1.5px] border-noir bg-blanc transition-colors duration-200 peer-checked:bg-vif peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-vif after:absolute after:top-[3px] after:left-[3px] after:size-[23px] after:rounded-full after:bg-noir after:transition-transform after:duration-200 after:ease-doux peer-checked:after:translate-x-6 peer-checked:after:bg-blanc" />
    </label>
  );
}
