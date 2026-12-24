import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { classes } from '../../ui';

interface Props {
  /** Adresse à ouvrir. Sans elle, la ligne ne se touche pas. */
  vers?: string;
  onClick?: () => void;
  image?: string | null;
  titre: ReactNode;
  details?: ReactNode[];
  /** À droite : une étiquette ou un bouton. */
  fin?: ReactNode;
  point?: boolean;
  /** Des gestes directs, sous la ligne. */
  actions?: ReactNode;
}

const CONTENU = 'flex min-h-[60px] w-full items-center gap-3.5 py-3.5 text-left no-underline';
const TRAIT = 'border-b border-noir/11';
const CADRE = `${CONTENU} ${TRAIT}`;

export function Vignette({ src, className }: { src: string | null | undefined; className?: string }) {
  return src
    ? <img src={src} alt="" loading="lazy" className={classes('h-[74px] w-14 shrink-0 bg-voile object-cover', className)} />
    : <span aria-hidden="true" className={classes('h-[74px] w-14 shrink-0 bg-voile', className)} />;
}

export function Ligne({ vers, onClick, image, titre, details = [], fin, point, actions }: Props) {
  const contenu = (
    <>
      {point && <span className="size-2.5 shrink-0 rounded-full bg-vif"><span className="sr-only">Nouveau</span></span>}
      {image !== undefined && <Vignette src={image} />}
      <span className="min-w-0 flex-1">
        <b className="block font-bold wrap-break-word">{titre}</b>
        {details.filter(Boolean).map((d, i) => <span key={i} className="block text-note text-doux">{d}</span>)}
      </span>
      {fin}
    </>
  );
  if (vers && actions) return <div className={classes(TRAIT, 'pb-2')}><Link to={vers} onClick={onClick} className={classes(CONTENU, 'pb-1')}>{contenu}</Link><div className="flex flex-wrap gap-x-5">{actions}</div></div>;
  if (vers) return <Link to={vers} onClick={onClick} className={CADRE}>{contenu}</Link>;
  return <div className={CADRE}>{contenu}</div>;
}

/** Une colonne sur téléphone, deux sur tablette. */
export const Liste = ({ children }: { children: ReactNode }) => <div className="tablette:grid tablette:grid-cols-2 tablette:gap-x-8">{children}</div>;

const TONS = { tendre: 'bg-tendre', noir: 'bg-noir text-blanc', gris: 'bg-inactif/60 text-inactif-texte' } as const;
export function Etiquette({ ton = 'tendre', children }: { ton?: keyof typeof TONS; children: ReactNode }) {
  return <span className={classes('shrink-0 rounded-full px-3 py-1 text-note font-bold', TONS[ton])}>{children}</span>;
}
