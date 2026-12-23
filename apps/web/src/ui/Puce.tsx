import type { ComponentProps, ReactNode } from 'react';
import { classes } from './classes';

/** Filtre à activer ou non. À placer dans un <GroupePuces>. */
export function Puce({ active, className, children, ...reste }: { active: boolean; children: ReactNode } & Omit<ComponentProps<'button'>, 'type' | 'aria-pressed'>) {
  return (
    <button {...reste} type="button" aria-pressed={active} className={classes('min-h-touche rounded-full border-[1.5px] border-noir px-[18px] font-medium transition-colors duration-200', active ? 'bg-noir text-blanc' : 'bg-blanc text-noir', className)}>
      {children}
    </button>
  );
}

export function GroupePuces({ nom, className, children }: { nom: string; className?: string; children: ReactNode }) {
  return <div role="group" aria-label={nom} className={classes('flex flex-wrap gap-2.5', className)}>{children}</div>;
}
