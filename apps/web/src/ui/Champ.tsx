import { type ComponentProps, type ReactNode, useId } from 'react';
import { classes } from './classes';

interface Commun { label: string; erreur?: string; aide?: ReactNode }

const CADRE = 'w-full border-[1.5px] bg-blanc text-base font-normal placeholder:text-doux';
const etat = (erreur: string | undefined) => (erreur ? 'border-erreur ring-2 ring-erreur' : 'border-noir');

function Enveloppe({ id, label, erreur, aide, children }: Commun & { id: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-semibold">{label}</label>
      {children}
      {aide && <p id={`${id}-aide`} className="text-note text-doux">{aide}</p>}
      {/* Toujours présent : les lecteurs d'écran annoncent le texte quand il arrive. */}
      <p id={`${id}-erreur`} role="alert" className="text-[15px] font-medium text-erreur empty:hidden">{erreur}</p>
    </div>
  );
}

const liens = (id: string, { erreur, aide }: Pick<Commun, 'erreur' | 'aide'>) => ({
  id,
  'aria-invalid': erreur ? true : undefined,
  'aria-describedby': [aide && `${id}-aide`, erreur && `${id}-erreur`].filter(Boolean).join(' ') || undefined,
});

/** `forme` : « pilule » dans la boutique, « carre » dans l'admin. `prefixe` : un court texte devant la saisie, comme « +221 ». */
export function Champ({ label, erreur, aide, forme = 'pilule', prefixe, className, ...reste }: Commun & { forme?: 'pilule' | 'carre'; prefixe?: string } & Omit<ComponentProps<'input'>, 'id'>) {
  const id = useId();
  return (
    <Enveloppe id={id} label={label} erreur={erreur} aide={aide}>
      <div className="relative">
        {prefixe && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[22px] flex items-center font-semibold">{prefixe}</span>}
        <input {...reste} {...liens(id, { erreur, aide })} className={classes(CADRE, 'min-h-[52px]', forme === 'pilule' ? 'rounded-full px-[22px]' : 'rounded-champ px-4', prefixe && 'pl-[72px]', etat(erreur), className)} />
      </div>
    </Enveloppe>
  );
}

/** Texte sur plusieurs lignes. */
export function ChampTexte({ label, erreur, aide, className, ...reste }: Commun & Omit<ComponentProps<'textarea'>, 'id'>) {
  const id = useId();
  return (
    <Enveloppe id={id} label={label} erreur={erreur} aide={aide}>
      <textarea rows={4} {...reste} {...liens(id, { erreur, aide })} className={classes(CADRE, 'min-h-[130px] rounded-champ px-4 py-3', etat(erreur), className)} />
    </Enveloppe>
  );
}
