import type { Avis as UnAvis } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { requetes } from '../../donnees/requetes';
import { classes } from '../../ui';
import { BoutonPause } from '../composants/BoutonPause';
import { tirer } from '../composants/tirer';
import { Titre } from '../composants/Titre';
import { useAlEcran } from '../outils';

/** Le temps de lire un avis d'une trentaine de mots. */
const LECTURE = 7000;

/** Les vrais avis publiés. Sans avis, la section n'existe pas. */
export function Avis() {
  const { data } = useQuery(requetes.avis());
  return data?.length ? <Section avis={data} /> : null;
}

function Section({ avis }: { avis: UnAvis[] }) {
  const [pause, setPause] = useState(useReducedMotion() ?? false);
  const [vu, setVu] = useState(0);
  const cadre = useRef<HTMLElement>(null);
  const rangee = useRef<HTMLDivElement>(null);
  const doigt = useRef(false);
  /** Début de la lecture en cours. Un toucher, un survol ou un autre avis la fait repartir. */
  const debut = useRef(0);
  const alEcran = useAlEcran(cadre, 0.25);
  /** Le bas de la section passe à la hauteur du bouton Musique : il laisse la place au nom (voir shop.css). */
  const enBas = useAlEcran(cadre, 0, '-60% 0px 0px 0px');
  const plusieurs = avis.length > 1;
  useEffect(() => tirer(rangee.current), []);
  useEffect(() => {
    if (pause || !alEcran || !plusieurs) return;
    // Sur un écran tactile, « :hover » reste après le doigt levé : seule une vraie souris compte.
    const souris = matchMedia('(hover: hover)').matches;
    debut.current = performance.now();
    const minuterie = setInterval(() => {
      const r = rangee.current!;
      const t = performance.now();
      if (doigt.current || r.matches(souris ? ':hover, :focus-visible' : ':focus-visible') || document.getElementById('racine')?.inert) debut.current = t;
      if (t - debut.current < LECTURE) return;
      debut.current = t;
      r.scrollTo({ left: ((Math.round(r.scrollLeft / r.clientWidth) + 1) % avis.length) * r.clientWidth, behavior: 'smooth' });
    }, 200);
    return () => clearInterval(minuterie);
  }, [pause, alEcran, plusieurs, avis.length]);
  useEffect(() => { debut.current = performance.now(); }, [vu]);
  const toucher = (pose: boolean) => { doigt.current = pose; debut.current = performance.now(); };
  return (
    <section ref={cadre} data-avis-en-bas={enBas || undefined} className="relative bg-tendre py-[clamp(56px,8vw,110px)]">
      <div className="page">
        <div className="mb-7 flex items-end justify-between gap-5">
          <Titre lignes={['Elles en parlent']} />
          {plusieurs && <BoutonPause pause={pause} basculer={() => setPause(!pause)} quoi="le défilement" />}
        </div>
        <div ref={rangee} role="group" tabIndex={0} aria-label="Avis des clientes" onTouchStart={() => toucher(true)} onTouchEnd={() => toucher(false)} onTouchCancel={() => toucher(false)} onKeyDown={() => toucher(false)} onScroll={(e) => setVu(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto">
          {avis.map((a) => (
            <figure key={a.id} className="flex min-h-[clamp(210px,24vw,330px)] flex-[0_0_100%] snap-start flex-col justify-between gap-[26px] pr-[4vw]">
              <blockquote className="max-w-[38ch] font-titre text-[clamp(28px,calc(20px+2vw),44px)] leading-[1.2] text-pretty wrap-anywhere">{a.message}</blockquote>
              <figcaption className="pr-14 tablette:max-w-[380px] tablette:pr-0"><b className="block text-[19px]">{a.nom}</b><span className="text-note text-doux">Cliente de Gnagnista Collection</span></figcaption>
            </figure>
          ))}
        </div>
        {plusieurs && <div aria-hidden="true" className="mt-[26px] flex gap-2">{avis.map((a, i) => <span key={a.id} className={classes('h-1 flex-[0_1_72px] rounded-xs transition-colors duration-300', i === vu ? 'bg-vif' : 'bg-noir/18')} />)}</div>}
      </div>
    </section>
  );
}
