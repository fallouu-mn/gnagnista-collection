import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { classes, Icone } from '../../ui';
import { requetes } from '../donnees';
import { pluriel } from '../outils';

interface Props {
  titre: string;
  /** Écran parent. Présent : une flèche « Retour » apparaît. */
  parent?: string;
  /** Les boutons principaux, toujours sous le pouce. */
  actions?: ReactNode;
  children: ReactNode;
}

const ROND = 'relative grid size-[46px] shrink-0 place-items-center rounded-full hover:bg-voile';

/** Revient à l'écran d'avant, ou au parent si la page a été ouverte directement. */
export function useRetour(parent: string): () => void {
  const { key } = useLocation();
  const aller = useNavigate();
  return () => { void (key === 'default' ? aller(parent, { replace: true }) : aller(-1)); };
}

export function Page({ titre, parent, actions, children }: Props) {
  return (
    <>
      <title>{`${titre} | Gnagnista Collection`}</title>
      <header className="sticky top-0 z-20 bg-blanc">
        <div className="mx-auto flex h-16 max-w-[720px] items-center gap-2 pr-2.5 pl-[18px] tablette:max-w-[900px]">
          {parent && <Retour parent={parent} />}
          <h1 className="flex-1 truncate py-1 text-[25px] tablette:text-[32px]">{titre}</h1>
          <Cloche />
          <Link to="/" aria-label="Quitter et voir la boutique" className={ROND}><Icone nom="fermer" /></Link>
        </div>
      </header>
      <main className="mx-auto max-w-[720px] px-[18px] pb-10 tablette:max-w-[900px]">
        {children}
        {actions && <div className="sticky bottom-[calc(68px+env(safe-area-inset-bottom))] z-10 mt-6 flex gap-2.5 bg-blanc py-3.5 *:flex-1 *:px-3.5 tablette:bottom-[calc(76px+env(safe-area-inset-bottom))] tablette:*:min-h-[60px]">{actions}</div>}
      </main>
    </>
  );
}

function Retour({ parent }: { parent: string }) {
  return <button type="button" aria-label="Retour" onClick={useRetour(parent)} className={classes(ROND, '-ml-3')}><Icone nom="retour" /></button>;
}

function Cloche() {
  const { pathname } = useLocation();
  const { data } = useQuery({ ...requetes.alertes(), select: (l) => l.filter((a) => !a.lue).length });
  if (pathname === '/admin/alertes') return null;
  const n = data ?? 0;
  return (
    <Link to="/admin/alertes" aria-label={n ? `Alertes, ${pluriel(n, 'nouvelle')}` : 'Alertes'} className={ROND}>
      <Icone nom="cloche" />
      <Pastille n={n} className="top-[3px] right-0.5" />
    </Link>
  );
}

export function Pastille({ n, className }: { n: number; className?: string }) {
  if (n === 0) return null;
  return <span aria-hidden="true" className={classes('absolute h-5 min-w-5 rounded-full bg-vif px-[5px] text-center text-[13px] leading-5 font-bold text-blanc', className)}>{n > 99 ? '99+' : n}</span>;
}

export const Sous = ({ children }: { children: ReactNode }) => <h2 className="mt-8 mb-3 text-[26px]">{children}</h2>;

/** Un lien discret, souligné en rose, avec une zone de toucher de 44 px. */
export const LIEN = 'inline-flex min-h-touche items-center font-semibold underline decoration-ruban decoration-3 underline-offset-6';
