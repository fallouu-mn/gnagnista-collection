import type { Accueil } from '@gnagnista/shared';
import { useReducedMotion } from 'motion/react';
import { type MouseEvent, type TouchEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { BoutonLien, classes } from '../../ui';
import { useRideau } from '../cadre/etatRideau';
import { BoutonPause } from '../composants/BoutonPause';
import { VideoDouce } from '../composants/VideoDouce';
import { useAlEcran, useMedia } from '../outils';
import { TitreEcrit } from './TitreEcrit';

const DUREE = 6400;
const PHRASES = ['Gnagnista Collection'];
const REMPLIT = 'zoom absolute inset-0 size-full object-cover';
/** Première vidéo : le visage est tout en haut, le cadre et le zoom partent de là. */
const cadrage = (i: number) => classes(REMPLIT, i ? 'object-[50%_38%]' : 'origin-[50%_6%] object-[50%_6%]');

/** Trois vidéos. Téléphone : une seule à la fois, un voile rose les sépare. Ensuite : côte à côte, chacune s'élargit à son tour. */
export function Ouverture({ accueil }: { accueil?: Accueil }) {
  const videos = accueil?.videos ?? [];
  const phrases = accueil?.phrases.length ? accueil.phrases : PHRASES;
  const telephone = useMedia('(max-width: 760px)');
  const reduit = useReducedMotion() ?? false;
  const [pause, setPause] = useState(reduit);
  const [active, setActive] = useState(0);
  // Repart de zéro à chaque passage, même si on revient sur la même vidéo.
  const [tour, setTour] = useState(0);
  const cadre = useRef<HTMLElement>(null);
  const voile = useRef<HTMLDivElement>(null);
  const change = useRef<ReturnType<typeof setTimeout>>(undefined);
  const doigt = useRef<number | null>(null);
  const alEcran = useAlEcran(cadre);
  const rideau = useRideau((s) => s.etat);
  useEffect(() => () => clearTimeout(change.current), []);

  const aller = (n: number, avecVoile: boolean) => {
    if (videos.length < 2) return;
    clearTimeout(change.current);
    const poser = () => { setActive((n + videos.length) % videos.length); setTour((t) => t + 1); };
    if (!avecVoile || !telephone || reduit) { poser(); return; }
    voile.current!.animate([{ transform: 'translateX(-130%)' }, { transform: 'translateX(130%)' }], { duration: 900, easing: 'cubic-bezier(.6,0,.35,1)' });
    // L'image change quand le voile la couvre.
    change.current = setTimeout(poser, 430);
  };
  const finDuDoigt = (e: TouchEvent) => {
    const ecart = e.changedTouches[0]!.clientX - (doigt.current ?? e.changedTouches[0]!.clientX);
    doigt.current = null;
    if (Math.abs(ecart) > 50) aller(active + (ecart < 0 ? 1 : -1), true);
  };

  return (
    <section
      ref={cadre} aria-label="Vidéos des collections" data-arret={!alEcran || undefined}
      onTouchStart={(e) => { doigt.current = e.touches[0]!.clientX; }} onTouchEnd={finDuDoigt}
      className="brume relative flex h-[calc(100svh-var(--spacing-entete)-var(--spacing-barre))] max-h-[1000px] min-h-[520px] gap-1.5 overflow-clip bg-tendre tablette:h-[calc(100svh-var(--spacing-entete-ordi))]"
    >
      {videos.map((v, i) => (
        <Volet
          key={v.id} numero={i + 1} lien={v.lien} actif={i === active}
          choisir={(e) => {
            // À la souris, un volet replié s'élargit d'abord. Au clavier, Entrée suit le lien.
            if (i === active || telephone || e.detail === 0) return;
            e.preventDefault();
            aller(i, false);
          }}
        >
          <img src={v.affiche} alt="" fetchPriority={i ? 'low' : 'high'} className={cadrage(i)} />
          <VideoDouce src={v.id} jouer={alEcran && !pause && (!telephone || i === active)} className={cadrage(i)} />
        </Volet>
      ))}
      <div ref={voile} aria-hidden="true" className="satin-voile pointer-events-none absolute -inset-x-[30%] -inset-y-[5%] z-3 -translate-x-[130%] tablette:hidden" />
      <div className="pointer-events-none absolute inset-x-bord bottom-[52px] z-4 grid justify-items-center gap-[clamp(16px,2vw,24px)] text-center tablette:bottom-[clamp(50px,6.5vw,92px)]">
        <TitreEcrit phrases={phrases} pause={pause} attend={!alEcran || rideau === 'baisse'} />
        <div className="pointer-events-auto flex gap-3 max-tablette:w-full">
          <BoutonLien to="/boutique" className="max-tablette:flex-1 max-tablette:px-2.5">Voir la collection</BoutonLien>
          <BoutonLien to="/promos" variante="contour" className="max-tablette:flex-1 max-tablette:px-2.5">Les promos</BoutonLien>
        </div>
        {/* La place est prise avant l'arrivée des vidéos. */}
        <div className="pointer-events-auto flex min-h-[46px] items-center gap-2.5 max-tablette:w-full">
          {videos.map((v, i) => (
            <span key={v.id} aria-hidden="true" className="h-1 overflow-hidden rounded-xs bg-noir/18 max-tablette:flex-1 tablette:w-[clamp(44px,7vw,92px)]">
              {i < active && <span className="block h-full bg-vif" />}
              {i === active && <span key={tour} className="progression block h-full bg-vif" style={{ animationDuration: `${DUREE}ms`, animationPlayState: pause || !alEcran || rideau === 'baisse' ? 'paused' : 'running' }} onAnimationEnd={() => aller(active + 1, true)} />}
            </span>
          ))}
          <BoutonPause pause={pause} basculer={() => setPause(!pause)} quoi="les animations" />
        </div>
      </div>
    </section>
  );
}

function Volet({ numero, lien, actif, choisir, children }: { numero: number; lien: string | null; actif: boolean; choisir: (e: MouseEvent) => void; children: React.ReactNode }) {
  const forme = classes(
    'cursor-pointer overflow-clip outline-offset-[-6px] max-tablette:absolute max-tablette:inset-0 tablette:relative tablette:flex-[1_1_0] tablette:transition-[flex-grow] tablette:duration-1000 tablette:ease-doux',
    'after:absolute after:inset-0 after:bg-ruban after:mix-blend-soft-light after:transition-opacity after:duration-800',
    actif ? 'tablette:grow-[1.75] after:opacity-0' : 'max-tablette:invisible after:opacity-90',
  );
  return lien
    ? <Link to={lien} aria-label={`Voir la tenue de la vidéo ${numero}`} draggable={false} onClick={choisir} className={forme}>{children}</Link>
    : <div onClick={choisir} className={forme}>{children}</div>;
}
