import type { ReactNode } from 'react';
import { classes } from '../../ui';

/** Une étape numérotée, reliée à la suivante. */
export function Pas({ numero, titre, dernier, children }: { numero: number; titre: string; dernier?: boolean; children?: ReactNode }) {
  return (
    <li className={classes('relative pb-[18px] pl-12', !dernier && 'after:absolute after:top-[34px] after:bottom-1 after:left-[15px] after:w-0.5 after:bg-tendre')}>
      <span aria-hidden="true" className="absolute -top-0.5 left-0 grid size-8 place-items-center rounded-full bg-noir font-bold text-blanc">{numero}</span>
      <b className="block text-lg">{titre}</b>
      {children && <div className="text-doux">{children}</div>}
    </li>
  );
}
