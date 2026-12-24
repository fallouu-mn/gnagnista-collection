import { classes, Icone, type NomIcone } from '../../ui';

const BASE = 'col-start-1 row-start-1 transition-[filter,opacity,transform] duration-200 ease-doux';
const CACHE = 'scale-60 opacity-0 blur-[5px]';

/** Une icône devient l'autre, avec un léger flou de 200 ms. */
export function IconeDouble({ avant, apres, change }: { avant: NomIcone; apres: NomIcone; change: boolean }) {
  return (
    <span className="grid place-items-center">
      <Icone nom={avant} className={classes(BASE, change && CACHE)} />
      <Icone nom={apres} className={classes(BASE, !change && CACHE)} />
    </span>
  );
}
