import { type ComponentProps, useId, useState } from 'react';
import { classes } from '../../ui';

/** Mot de passe avec « Voir ». */
export function ChampMotDePasse({ erreur, label = 'Mot de passe', ...reste }: { erreur?: string; label?: string } & Omit<ComponentProps<'input'>, 'id' | 'type' | 'className'>) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-semibold">{label}</label>
      <div className="relative">
        <input
          autoComplete="current-password" autoCapitalize="none" spellCheck={false} {...reste} id={id} type={visible ? 'text' : 'password'}
          aria-invalid={erreur ? true : undefined} aria-describedby={erreur ? `${id}-erreur` : undefined}
          className={classes('min-h-[52px] w-full rounded-champ border-[1.5px] bg-blanc pr-[84px] pl-4 text-base', erreur ? 'border-erreur ring-2 ring-erreur' : 'border-noir')}
        />
        <button type="button" aria-pressed={visible} aria-label="Voir le mot de passe" onClick={() => setVisible(!visible)} className="absolute inset-y-0 right-1.5 min-w-touche px-3 font-semibold underline decoration-ruban decoration-3 underline-offset-6">
          {visible ? 'Cacher' : 'Voir'}
        </button>
      </div>
      <p id={`${id}-erreur`} role="alert" className="text-[15px] font-medium text-erreur empty:hidden">{erreur}</p>
    </div>
  );
}
