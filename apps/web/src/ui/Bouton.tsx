import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { classes } from './classes';
import { Icone, type NomIcone } from './Icone';

export type VarianteBouton = 'vif' | 'noir' | 'blanc' | 'contour' | 'texte';

const BASE = 'inline-flex min-h-bouton items-center justify-center gap-2.5 text-center font-semibold no-underline transition-[transform,background-color] duration-200 ease-doux active:scale-[.97] motion-reduce:active:scale-100';
const VARIANTES: Record<VarianteBouton, string> = {
  vif: 'rounded-full px-[30px] bg-vif text-blanc',
  noir: 'rounded-full px-[30px] bg-noir text-blanc',
  blanc: 'rounded-full px-[30px] bg-blanc text-noir',
  contour: 'rounded-full px-[30px] bg-blanc/80 text-noir inset-ring-[1.5px] inset-ring-noir',
  texte: 'px-1 underline decoration-ruban decoration-3 underline-offset-7',
};
const INACTIF = 'rounded-full px-[30px] bg-inactif text-inactif-texte active:scale-100';

interface Commun { variante?: VarianteBouton; large?: boolean; children: ReactNode; className?: string }

interface PropsBouton extends Commun, Omit<ComponentProps<'button'>, 'children' | 'className'> {
  /** Garde le focus et empêche un deuxième envoi pendant l'attente. */
  enCours?: boolean;
}

export function Bouton({ variante = 'vif', large, enCours, disabled, className, children, onClick, type = 'button', ...reste }: PropsBouton) {
  const cliquer = (e: MouseEvent<HTMLButtonElement>) => {
    // preventDefault arrête aussi l'envoi du formulaire.
    if (enCours) e.preventDefault();
    else onClick?.(e);
  };
  return (
    <button {...reste} type={type} disabled={disabled} aria-disabled={enCours || undefined} aria-busy={enCours || undefined} onClick={cliquer} className={classes(BASE, disabled ? INACTIF : VARIANTES[variante], large && 'w-full', className)}>
      {enCours && <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}

/** Même apparence, pour changer de page. */
export function BoutonLien({ variante = 'vif', large, className, children, ...reste }: Commun & Omit<LinkProps, 'children' | 'className'>) {
  return <Link {...reste} className={classes(BASE, VARIANTES[variante], large && 'w-full', className)}>{children}</Link>;
}

/** Même apparence, pour sortir du site (WhatsApp, Wave). S'ouvre dans le même onglet. */
export function BoutonExterne({ variante = 'vif', large, className, children, ...reste }: Commun & Omit<ComponentProps<'a'>, 'children' | 'className'> & { href: string }) {
  return <a {...reste} className={classes(BASE, VARIANTES[variante], large && 'w-full', className)}>{children}</a>;
}

/** Bouton rond avec une icône seule. `nom` est lu par les lecteurs d'écran. */
export function BoutonIcone({ icone, nom, className, type = 'button', ...reste }: { icone: NomIcone; nom: string } & Omit<ComponentProps<'button'>, 'children' | 'aria-label'>) {
  return (
    <button {...reste} type={type} aria-label={nom} className={classes('grid size-[46px] shrink-0 place-items-center rounded-full hover:bg-voile', className)}>
      <Icone nom={icone} />
    </button>
  );
}
