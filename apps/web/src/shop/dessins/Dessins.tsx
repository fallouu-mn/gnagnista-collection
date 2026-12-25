import { type ReactNode, useId } from 'react';
import { classes } from '../../ui';

/** Petits dessins au ruban et à la couronne. Ils se jouent une fois (shop.css, « Dessins ») et restent entiers sans animation. */
function Cadre({ boite, className, children }: { boite: string; className?: string; children: ReactNode }) {
  return <svg viewBox={boite} aria-hidden="true" className={classes('dessin overflow-visible', className)}>{children}</svg>;
}

function Satin({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" x2="1" y1="0" y2=".25" spreadMethod="reflect">
        <stop stopColor="#fbc4d6" /><stop offset=".45" stopColor="#f5508f" /><stop offset=".7" stopColor="#fda7c4" /><stop offset="1" stopColor="#ec2f78" />
      </linearGradient>
    </defs>
  );
}

/** Hauteur sur largeur de l'image de la couronne. */
const RAPPORT = 306 / 588;

/** Un ruban qui se dessine d'un trait. `pathLength` ramène sa longueur à 1. */
const Trait = ({ d, id, className }: { d: string; id: string; className?: string }) => <path d={d} pathLength={1} fill="none" stroke={`url(#${id})`} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" className={classes('trait', className)} />;

const Couronne = ({ x, y, largeur, className }: { x: number; y: number; largeur: number; className: string }) => <image href="/marque/couronne.webp" x={x} y={y} width={largeur} height={largeur * RAPPORT} className={className} />;

/** Merci : les deux brins arrivent, les boucles s'ouvrent, le nœud se serre, la couronne se pose. 1,35 seconde en tout. */
export function DessinMerci({ className }: { className?: string }) {
  return (
    <Cadre boite="-120 -86 240 154" className={className}>
      <g className="brin-gauche fill-ruban"><path d="M-4 6C-22 30-34 44-46 66l16-6 6 10C-12 48-2 28 4 8z" /></g>
      <g className="brin-droit fill-ruban"><path d="M4 6C22 30 34 44 46 66l-16-6-6 10C12 48 2 28-4 8z" /></g>
      <g className="boucle"><path className="fill-vif" d="M0 0C-26-40-72-44-74-14-76 20-30 22 0 0z" /><path fill="#fda7c4" d="M-10-3C-30-26-58-28-60-12-61 4-32 6-10-3z" /></g>
      <g className="boucle"><path className="fill-vif" d="M0 0C26-40 72-44 74-14 76 20 30 22 0 0z" /><path fill="#fda7c4" d="M10-3C30-26 58-28 60-12 61 4 32 6 10-3z" /></g>
      <rect x="-11" y="-13" width="22" height="25" rx="8" fill="#ec2f78" className="serre" />
      <Couronne x={-42} y={-34 - 84 * RAPPORT} largeur={84} className="se-pose" />
    </Cadre>
  );
}

/** Panier vide : le ruban dessine un sac, ouvert. */
export function DessinPanier({ className }: { className?: string }) {
  const id = useId();
  return (
    <Cadre boite="0 0 150 140" className={className}>
      <Satin id={id} />
      <Trait id={id} d="M28 50 20 122Q19 132 30 132H120Q131 132 130 122L122 50Q121 46 116 46H34Q29 46 28 50Z" />
      <Trait id={id} d="M52 68V34C52 4 98 4 98 34V68" className="ensuite" />
    </Cadre>
  );
}

/** Aucun résultat : le ruban fait une loupe, et n'attrape rien. */
export function DessinRecherche({ className }: { className?: string }) {
  const id = useId();
  return (
    <Cadre boite="0 0 180 140" className={className}>
      <Satin id={id} />
      <Trait id={id} d="M6 118C34 138 58 122 78 98 58 76 62 30 100 26 142 22 156 74 122 94 106 103 90 102 78 98" />
      <Trait id={id} d="M88 58C92 48 98 44 106 43" className="ensuite" />
    </Cadre>
  );
}

/** Page introuvable : la couronne a glissé du ruban. */
export function DessinPerdu({ className }: { className?: string }) {
  const id = useId();
  return (
    <Cadre boite="0 0 200 140" className={className}>
      <Satin id={id} />
      <Trait id={id} d="M6 112C40 88 66 136 100 114S162 92 194 112" />
      <Couronne x={58} y={108 - 84 * RAPPORT} largeur={84} className="bascule" />
    </Cadre>
  );
}

/** Une page sans contenu : un dessin, une phrase courte, un bouton pour continuer. */
export function PageVide({ dessin, children, suite, className }: { dessin: ReactNode; children: ReactNode; suite: ReactNode; className?: string }) {
  return <div className={classes('grid justify-items-start gap-6', className)}>{dessin}<div className="text-xl text-balance">{children}</div>{suite}</div>;
}
