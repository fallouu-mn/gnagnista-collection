import type { ProduitCarte } from '@gnagnista/shared';
import { Link } from 'react-router';
import { classes } from '../../ui';
import { messagePastille, Prix } from './Prix';

const REMPLIT = 'absolute inset-0 size-full object-cover';

/** `data-carte` et `data-photo` servent à la deuxième photo automatique et à la photo qui s'agrandit. */
export function CarteProduit({ produit: p, tot, className, classePhoto = 'aspect-3/4' }: { produit: ProduitCarte; /** Photo visible dès l'arrivée : chargée sans attendre. */ tot?: boolean; className?: string; classePhoto?: string }) {
  const [une, deux] = p.photos;
  const pastille = messagePastille(p);
  const chargement = tot ? 'eager' : 'lazy';
  return (
    <Link to={`/produit/${p.slug}`} data-carte className={classes('group flex flex-col gap-[3px] bg-blanc', className)}>
      <span className={classes('relative mb-[9px] block overflow-clip bg-voile', classePhoto)}>
        {une && <img data-photo={p.slug} src={une.url} alt={une.alt} loading={chargement} width="720" height="960" className={REMPLIT} />}
        {deux && <img src={deux.url} alt="" loading="lazy" width="720" height="960" className={`${REMPLIT} transition-[clip-path] duration-600 ease-doux [clip-path:inset(0_0_100%_0)] group-hover:[clip-path:inset(0)] group-focus-visible:[clip-path:inset(0)] group-data-vu:[clip-path:inset(0)]`} />}
        {pastille && <span className={classes('absolute bottom-2.5 left-2.5 z-1 rounded-full px-[11px] py-[3px] text-note font-bold text-blanc', p.pourcentage > 0 && p.stockTotal > 0 ? 'bg-vif' : 'bg-noir')}>{pastille}</span>}
      </span>
      <b className="font-semibold">{p.nom}</b>
      <Prix produit={p} />
    </Link>
  );
}
