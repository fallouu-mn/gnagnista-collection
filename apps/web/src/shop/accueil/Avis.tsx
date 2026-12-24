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

const PAS = 3000;
/** Après un toucher, on laisse le temps de lire. */
const REPOS = 8000;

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
  const touche = useRef(-Infinity);
  const alEcran = useAlEcran(cadre, 0.4);
  const plusieurs = avis.length > 1;
  useEffect(() => tirer(rangee.current), []);
  useEffect(() => {
    if (pause || !alEcran || !plusieurs) return;
    const minuterie = setInterval(() => {
      const r = rangee.current!;
      if (r.matches(':hover, :focus-visible') || performance.now() - touche.current < REPOS || document.getElementById('racine')?.inert) return;
      r.scrollTo({ left: ((Math.round(r.scrollLeft / r.clientWidth) + 1) % avis.length) * r.clientWidth, behavior: 'smooth' });
    }, PAS);
    return () => clearInterval(minuterie);
  }, [pause, alEcran, plusieurs, avis.length]);
  const noter = () => { touche.current = performance.now(); };
  return (
    <section ref={cadre} className="relative bg-tendre py-[clamp(56px,8vw,110px)]">
      <div className="page">
        <div className="mb-7 flex items-end justify-between gap-5">
          <Titre lignes={['Elles en parlent']} />
          {plusieurs && <BoutonPause pause={pause} basculer={() => setPause(!pause)} quoi="le défilement" />}
        </div>
        <div ref={rangee} role="group" tabIndex={0} aria-label="Avis des clientes" onPointerDown={noter} onKeyDown={noter} onScroll={(e) => setVu(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto">
          {avis.map((a) => (
            <figure key={a.id} className="flex min-h-[clamp(210px,24vw,330px)] flex-[0_0_100%] snap-start flex-col justify-between gap-[26px] pr-[4vw]">
              <blockquote className={classes('font-titre leading-[1.08] text-balance wrap-anywhere', a.message.length > 90 ? 'max-w-[38ch] text-[clamp(24px,3.2vw,44px)]' : 'max-w-[22ch] text-[clamp(32px,5.6vw,76px)]')}>{a.message}</blockquote>
              <figcaption><b className="block text-[19px]">{a.nom}</b><span className="text-note text-doux">Cliente de Gnagnista Collection</span></figcaption>
            </figure>
          ))}
        </div>
        {plusieurs && <div aria-hidden="true" className="mt-[26px] flex gap-2">{avis.map((a, i) => <span key={a.id} className={classes('h-1 flex-[0_1_72px] rounded-xs transition-colors duration-300', i === vu ? 'bg-vif' : 'bg-noir/18')} />)}</div>}
      </div>
    </section>
  );
}
