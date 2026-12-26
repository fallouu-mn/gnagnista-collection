import type { ProduitCarte } from '@gnagnista/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { classes } from '../../ui';
import { estFini, messagePastille, Prix, SOLD_OUT } from './Prix';

const REMPLIT = 'absolute inset-0 size-full object-cover';

/** `data-carte` et `data-photo` servent à la deuxième photo automatique et à la photo qui s'agrandit. */
export function CarteProduit({ produit: p, tot, className, classePhoto = 'aspect-3/4' }: { produit: ProduitCarte; /** Photo visible dès l'arrivée : chargée sans attendre. */ tot?: boolean; className?: string; classePhoto?: string }) {
  const [une, deux] = p.photos;
  const pastille = messagePastille(p);
  const fini = estFini(p);
  const remplit = classes(REMPLIT, fini && 'opacity-75 grayscale-85');
  const chargement = tot ? 'eager' : 'lazy';
  const [manque, setManque] = useState(false);
  return (
    <Link to={`/produit/${p.slug}`} data-carte className={classes('group flex flex-col gap-[3px] bg-blanc', className)}>
      <span className={classes('relative mb-[9px] block overflow-clip', fini ? 'bg-blanc' : 'bg-voile', classePhoto)}>
        {une && !manque && <img data-photo={p.slug} src={une.url} alt={une.alt} loading={chargement} width="720" height="960" onError={() => setManque(true)} className={remplit} />}
        {/* Plutôt que l'icône cassée du navigateur. */}
        {manque && <span className="absolute inset-0 grid place-items-center p-4 text-center text-doux">Photo indisponible pour le moment</span>}
        {deux && !manque && <img src={deux.url} alt="" loading="lazy" width="720" height="960" className={`${remplit} transition-[clip-path] duration-600 ease-doux [clip-path:inset(0_0_100%_0)] group-hover:[clip-path:inset(0)] group-focus-visible:[clip-path:inset(0)] group-data-vu:[clip-path:inset(0)]`} />}
        {pastille && <span className={classes('absolute bottom-2.5 left-2.5 z-1 rounded-full px-[11px] py-[3px] text-note font-bold text-blanc', p.pourcentage > 0 ? 'bg-vif' : 'bg-noir')}>{pastille}</span>}
        {fini && <span lang="en" className="absolute inset-x-0 top-1/2 z-2 -translate-y-1/2 bg-blanc/94 px-1.5 py-3.5 text-center font-titre text-[clamp(24px,7vw,34px)] leading-none text-noir">{SOLD_OUT}</span>}
      </span>
      <b className="font-semibold">{p.nom}</b>
      <Prix produit={p} className={fini ? 'text-doux' : undefined} />
    </Link>
  );
}
