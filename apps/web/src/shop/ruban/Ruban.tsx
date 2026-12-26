import { useEffect, useRef } from 'react';
import { auRepos } from '../outils';
import { hauteursDe, partDessinee, tracer } from './trace';
import { useReduit } from '../../ui';

const POINTS = 80;

/** Le ruban du logo se dessine pendant le défilement et finit en nœud. À placer dans un parent `relative` qui contient les sections. */
export function Ruban() {
  const dessin = useRef<SVGSVGElement>(null);
  const reduit = useReduit();
  useEffect(() => {
    const svg = dessin.current!;
    const chemin = svg.querySelector('path')!;
    const page = svg.parentElement!;
    let hauteurs: number[] = [];
    let longueur = 0;
    let image = 0;

    const dessiner = () => {
      image = 0;
      if (!hauteurs.length) return;
      const part = reduit ? 1 : partDessinee(hauteurs, scrollY + innerHeight * 0.72);
      chemin.style.strokeDashoffset = String(longueur * (1 - part));
      page.toggleAttribute('data-noue', part > 0.985);
    };
    const bouge = () => { image ||= requestAnimationFrame(dessiner); };

    const mesurer = () => {
      const [nouveautes, grille, articles, etapes, liste, noeud] = ['debut', 'grille', 'articles', 'etapes', 'liste', 'fin'].map((r) => page.querySelector(`[data-ruban=${r}]`)?.getBoundingClientRect());
      hauteurs = [];
      chemin.removeAttribute('d');
      page.removeAttribute('data-noue');
      // Les étapes attendent les réglages : pas de ruban sans elles.
      if (!nouveautes || !grille || !articles || !etapes || !liste || !noeud) return;
      const o = page.getBoundingClientRect();
      const telephone = innerWidth <= 760;
      svg.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`);
      svg.setAttribute('height', String(o.height));
      chemin.setAttribute('stroke-width', telephone ? '9' : '22');
      const trace = tracer({
        largeur: o.width, telephone,
        nouveautes: { haut: nouveautes.top - o.top, hauteur: nouveautes.height, gauche: grille.left, bas: articles.bottom - o.top },
        etapes: { haut: etapes.top - o.top, bas: liste.bottom - o.top },
        noeud: { gauche: noeud.left, haut: noeud.top - o.top, largeur: noeud.width },
      });
      chemin.setAttribute('d', trace);
      longueur = chemin.getTotalLength();
      chemin.style.strokeDasharray = String(longueur);
      hauteurs = hauteursDe(trace, POINTS);
      dessiner();
    };
    // Une photo qui arrive, un avis de plus, l'écran qui tourne : on remesure, une fois pour tous.
    let annuler = () => {};
    const taille = new ResizeObserver(() => { annuler(); annuler = auRepos(mesurer); });
    taille.observe(page);
    addEventListener('scroll', bouge, { passive: true });
    return () => { taille.disconnect(); annuler(); removeEventListener('scroll', bouge); cancelAnimationFrame(image); };
  }, [reduit]);
  return (
    <svg ref={dessin} aria-hidden="true" className="pointer-events-none absolute top-0 left-0 w-full overflow-visible">
      <defs>
        <linearGradient id="satin-ruban" x1="0" x2="1" y1="0" y2=".25" spreadMethod="reflect">
          <stop stopColor="#fbc4d6" /><stop offset=".45" stopColor="#f5508f" /><stop offset=".7" stopColor="#fda7c4" /><stop offset="1" stopColor="#ec2f78" />
        </linearGradient>
      </defs>
      <path fill="none" stroke="url(#satin-ruban)" strokeLinecap="round" />
    </svg>
  );
}

/** Le nœud posé sur le message de commande, quand le ruban arrive. */
export function Noeud() {
  return (
    <svg viewBox="-80 -50 160 120" aria-hidden="true" className="noeud absolute top-0 left-1/2 w-[clamp(120px,16vw,190px)] -translate-x-1/2 -translate-y-[62%]">
      <g className="fill-ruban"><path d="M-4 6C-22 30-34 44-46 66l16-6 6 10C-12 48-2 28 4 8z" /><path d="M4 6C22 30 34 44 46 66l-16-6-6 10C12 48 2 28-4 8z" /></g>
      <g className="fill-vif"><path d="M0 0C-26-40-72-44-74-14-76 20-30 22 0 0z" /><path d="M0 0C26-40 72-44 74-14 76 20 30 22 0 0z" /></g>
      <g fill="#fda7c4"><path d="M-10-3C-30-26-58-28-60-12-61 4-32 6-10-3z" /><path d="M10-3C30-26 58-28 60-12 61 4 32 6 10-3z" /></g>
      <rect x="-11" y="-13" width="22" height="25" rx="8" fill="#ec2f78" />
    </svg>
  );
}
