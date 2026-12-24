import type { ProduitCarte } from '@gnagnista/shared';
import { useQueries } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { classes, GroupePuces, Puce } from '../../ui';
import { Prix } from '../composants/Prix';
import { Titre } from '../composants/Titre';
import { duosDe } from './duos';
import { useNouveautes } from './Nouveautes';

/** Seules les fiches donnent « Compléter la tenue » : on ne lit que celles des derniers articles. */
const FICHES_LUES = 4;

/** Deux articles que la vendeuse a reliés. Sans lien entre des articles en stock, la section n'existe pas. */
export function ADeux() {
  const recents = useNouveautes().data?.produits.slice(0, FICHES_LUES) ?? [];
  // On attend toutes les fiches : la section n'arrive qu'une fois, avec ses duos définitifs.
  const duos = useQueries({
    queries: recents.map((p) => requetes.produit(p.slug)),
    combine: (lues) => (lues.some((r) => r.isPending) ? [] : duosDe(lues.flatMap((r) => r.data ?? []))),
  });
  const [choisi, setChoisi] = useState(0);
  const duo = duos[choisi] ?? duos[0];
  if (!duo) return null;
  return (
    <section className="relative grid items-stretch bg-voile min-[861px]:grid-cols-[1.1fr_1fr]">
      <div className="relative aspect-[1/1.12] overflow-clip min-[861px]:aspect-auto min-[861px]:min-h-[min(92vh,820px)]">
        <div data-profondeur=".06" className="absolute inset-0 scale-112">
          {duos.map((d) => (
            <div key={d[0].id} aria-hidden={d !== duo} className={classes('absolute inset-0 grid grid-cols-2 gap-1.5 bg-voile transition-[clip-path] duration-600 ease-doux', d === duo ? 'z-1 [clip-path:inset(0)]' : '[clip-path:inset(0_0_100%_0)]')}>
              {d.map((p) => <img key={p.id} src={p.photos[0]!.url} alt={p.photos[0]!.alt} loading="lazy" className="size-full min-h-0 object-cover object-[50%_20%]" />)}
            </div>
          ))}
        </div>
        {duo.map((p, i) => (
          <Link key={p.id} to={`/produit/${p.slug}`} aria-label={`Voir ${p.nom}`} style={{ left: `${25 + 50 * i}%` }} className="absolute top-[44%] z-2 -m-[22px] grid size-touche place-items-center rounded-full bg-blanc text-[26px] leading-none text-vif shadow-[0_0_0_7px_#ffffff66] transition-transform duration-200 ease-doux hover:scale-110">+</Link>
        ))}
      </div>
      <div className="flex flex-col items-start justify-center gap-[22px] px-bord py-[clamp(40px,6vw,96px)]">
        <Titre lignes={['À porter', 'à deux']} />
        <p className="max-w-[44ch]">Deux articles qui vont bien ensemble. Prenez les deux, ou partagez avec votre amie.</p>
        {duos.length > 1 && (
          <GroupePuces nom="Les duos">{duos.map((d, i) => <Puce key={d[0].id} active={d === duo} onClick={() => setChoisi(i)}>{d[0].nom}</Puce>)}</GroupePuces>
        )}
        <ul className="w-full max-w-[480px]">{duo.map((p) => <Ligne key={p.id} produit={p} />)}</ul>
      </div>
    </section>
  );
}

const Ligne = ({ produit: p }: { produit: ProduitCarte }) => (
  <li>
    <Link to={`/produit/${p.slug}`} className="flex justify-between gap-4 border-b border-noir/13 py-4 hover:text-vif">
      <b className="font-semibold">{p.nom}</b>
      <Prix produit={p} className="justify-end text-noir" />
    </Link>
  </li>
);
