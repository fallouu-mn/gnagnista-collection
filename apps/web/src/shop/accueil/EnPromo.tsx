import { type ProduitCarte, VIDEOS_DEPART } from '@gnagnista/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { estFini, Prix, reduction } from '../composants/Prix';
import { pluriel } from '../composants/textes';
import { tirer } from '../composants/tirer';
import { Titre } from '../composants/Titre';
import { useAnimations } from '../composants/animations';
import { VideoDouce } from '../composants/VideoDouce';
import { useAlEcran } from '../outils';
import { premiereFin, reste } from './rebours';

/** Le décor de cette section : toujours la 2e vidéo du site, quels que soient les articles et les vidéos choisies pour l'ouverture. */
const DECOR = VIDEOS_DEPART[1]!;

/** Les promos en cours, encore en stock. Sans promo, la section n'existe pas. */
export function EnPromo() {
  const { data } = useQuery(requetes.produits({ promo: true }));
  const produits = data?.produits.filter((p) => !estFini(p));
  return produits?.length ? <Section produits={produits} /> : null;
}

function Section({ produits }: { produits: ProduitCarte[] }) {
  const section = useRef<HTMLElement>(null);
  const alEcran = useAlEcran(section);
  // La section dépasse un peu sous l'ouverture. Sa vidéo attend d'être vraiment vue : deux à la fois divisent la fluidité par deux.
  const bienVue = useAlEcran(section, 0.35);
  const pause = useAnimations((a) => a.pause);
  return (
    <section ref={section} data-arret={!alEcran || pause || undefined} className="relative isolate overflow-clip bg-vif pt-[clamp(104px,12vw,170px)] pb-[clamp(56px,8vw,110px)] text-blanc">
      {/* L'image reste derrière : la vidéo n'est pas encore là, ou le téléphone la refuse. */}
      <div aria-hidden="true" className="zoom absolute inset-0 opacity-26 mix-blend-luminosity *:absolute *:inset-0 *:size-full *:object-cover *:object-[50%_30%]">
        <img src={DECOR.affiche} alt="" loading="lazy" />
        <VideoDouce src={DECOR.id} jouer={bienVue && !pause} />
      </div>
      <div className="relative">
        <div className="page mb-9 flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
          <Titre lignes={['En promo']} />
          <Rebours produits={produits} />
        </div>
        <ul ref={tirer} tabIndex={0} aria-label="Articles en promo" className="rail flex snap-x snap-mandatory gap-[18px] overflow-x-auto outline-offset-[-3px] focus-visible:outline-blanc">
          {produits.map((p) => (
            <li key={p.id} className="min-w-0 flex-[0_0_min(84vw,600px)] snap-start">
              <Link to={`/produit/${p.slug}`} className="grid h-full grid-cols-[1.05fr_1fr] bg-blanc text-noir outline-offset-[-3px]">
                <span className="block aspect-3/4 overflow-clip bg-voile">{p.photos[0] && <img data-photo={p.slug} src={p.photos[0].url} alt={p.photos[0].alt} loading="lazy" draggable={false} width="720" height="960" className="size-full object-cover" />}</span>
                <span className="flex flex-col gap-2 p-[clamp(16px,2.4vw,30px)]">
                  <span className="mb-auto font-titre text-[clamp(44px,7vw,84px)] leading-[.9] text-vif">{reduction(p.pourcentage)}</span>
                  <b className="font-titre text-moyen font-normal text-balance">{p.nom}</b>
                  <Prix produit={p} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Le temps jusqu'à la vraie fin de la promo. */
function Rebours({ produits }: { produits: ProduitCarte[] }) {
  const cache = useQueryClient();
  const [maintenant, setMaintenant] = useState(Date.now);
  const prochaine = premiereFin(produits, maintenant);
  const fin = prochaine?.fin;
  useEffect(() => {
    if (!fin) return;
    const minuterie = setInterval(() => {
      setMaintenant(Date.now());
      // Finie : on redemande les prix, on ne les devine pas.
      if (Date.now() > fin) void cache.invalidateQueries({ queryKey: ['boutique', 'produits'] });
    }, 20_000);
    return () => clearInterval(minuterie);
  }, [fin, cache]);
  if (!prochaine) return null;
  const { jours, heures, minutes } = reste(prochaine.fin, maintenant);
  const intro = prochaine.seule ? 'Fin dans' : 'Première fin dans';
  return (
    <div role="timer" aria-label={`${intro} ${pluriel(jours, 'jour')}, ${pluriel(heures, 'heure')} et ${pluriel(minutes, 'minute')}`}>
      {!prochaine.seule && <p aria-hidden="true" className="mb-1 text-note [text-shadow:0_0_5px_var(--color-vif),0_0_9px_var(--color-vif)]">{intro}</p>}
      <div aria-hidden="true" className="flex gap-[18px]">
        {([[jours, 'jours'], [heures, 'heures'], [minutes, 'minutes']] as const).map(([n, unite]) => (
          <div key={unite}><b className="block font-titre text-[clamp(32px,4vw,48px)] leading-none font-normal tabular-nums">{String(n).padStart(2, '0')}</b><span className="text-note [text-shadow:0_0_5px_var(--color-vif),0_0_9px_var(--color-vif)]">{unite}</span></div>
        ))}
      </div>
    </div>
  );
}
