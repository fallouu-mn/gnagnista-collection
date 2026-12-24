import type { Statistiques } from '@gnagnista/shared';
import { classes } from '../../ui';

/** Petites barres décoratives, une par jour, sur fond rose vif. Les nombres sont écrits à côté ou dans l'écran Visites. */
export function Barres({ jours, large }: { jours: Statistiques['parJour']; large?: boolean }) {
  const max = Math.max(1, ...jours.map((j) => j.visiteuses));
  return (
    <span aria-hidden="true" className={classes('flex h-16 items-end', large ? 'w-full gap-[2px]' : 'gap-[5px]')}>
      {jours.map((j, i) => <i key={j.jour} className={classes(large ? 'min-w-0 flex-1' : 'w-3', i === jours.length - 1 ? 'bg-blanc' : 'bg-blanc/50')} style={{ height: `${Math.max(3, (j.visiteuses / max) * 100)}%` }} />)}
    </span>
  );
}
