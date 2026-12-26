import { type Duo, POINTS_DEPART, type ProduitCarte } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { type CSSProperties, useState } from 'react';
import { Link } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { classes, GroupePuces, PHOTO_CADREE, placer, Puce } from '../../ui';
import { Prix } from '../composants/Prix';
import { Titre } from '../composants/Titre';
import { deuxLignes } from './titre';

/** Les duos choisis par la vendeuse. Le serveur n'envoie que ceux qui se vendent encore ; sans duo, la section n'existe pas. */
export function ADeux() {
  const { data } = useQuery(requetes.aDeux());
  const [choisi, setChoisi] = useState(0);
  // Le duo quitté reste dessous, pendant que le nouveau entre par la droite. Les autres attendent derrière : cachés d'une autre façon, leur photo ne se chargerait pas.
  const [quitte, setQuitte] = useState<number>();
  const duos = data?.duos ?? [];
  const duo = duos[choisi] ?? duos[0];
  if (!data || !duo) return null;
  // Deux photos entières côte à côte demandent moins de hauteur qu'une photo des deux tenues.
  const hauteur = duos.some((d) => d.photo) ? 'aspect-[1/1.12] min-[861px]:min-h-[min(92vh,820px)]' : 'aspect-[1/.8] min-[861px]:min-h-[min(74vh,660px)]';
  return (
    <section className="relative grid items-stretch bg-voile min-[861px]:grid-cols-[1.1fr_1fr]">
      <div className={classes('relative overflow-clip min-[861px]:aspect-auto', hauteur)}>
        {duos.map((d, i) => (
          <div key={i} inert={d !== duo} aria-hidden={d !== duo} className={classes('absolute inset-0 bg-voile', d === duo ? classes('z-2', quitte !== undefined && 'entre-droite') : i === quitte && 'z-1')}>
            {d.photo ? <PhotoADeux duo={d} photo={d.photo} /> : <DeuxPhotos duo={d} />}
          </div>
        ))}
      </div>
      {/* Le bouton WhatsApp reste en bas à droite : rien ne passe dessous. */}
      <div className="flex flex-col items-start justify-center gap-[22px] px-bord py-[clamp(40px,6vw,96px)] min-[1180px]:pr-[200px]">
        <Titre lignes={deuxLignes(data.titre)} />
        {data.phrase && <p className="max-w-[44ch]">{data.phrase}</p>}
        {duos.length > 1
          ? <GroupePuces nom="Les duos">{duos.map((d, i) => <Puce key={i} active={d === duo} onClick={() => { if (d !== duo) { setQuitte(duos.indexOf(duo)); setChoisi(i); } }}>{d.nom}</Puce>)}</GroupePuces>
          : <p className="font-titre text-moyen">{duo.nom}</p>}
        <ul className="grid w-full max-w-[480px] gap-[22px]">{duo.produits.map((p) => <Ligne key={p.id} produit={p} />)}</ul>
      </div>
    </section>
  );
}

/** Les boutons vivent avec la photo : ils restent sur la tenue quand elle bouge, à toutes les largeurs. */
function PhotoADeux({ duo: { photo: _photo, points, produits }, photo }: { duo: Duo; photo: string }) {
  // La forme de la photo se sait une fois chargée. 0 : elle ne s'est pas chargée, les boutons prennent leur place de départ.
  const [ratio, setRatio] = useState<number>();
  const place = (i: 0 | 1) => (points && ratio ? placer(points[i], ratio) : { left: `${POINTS_DEPART[i].x}%`, top: `${POINTS_DEPART[i].y}%` });
  // La photo est agrandie de 12 % pour pouvoir bouger : le bouton, lui, garde ses 44 px.
  return (
    <div data-profondeur=".06" className="absolute inset-0 scale-112" style={{ containerType: 'size' }}>
      <img src={photo} alt={`${produits[0].nom} et ${produits[1].nom}, portés ensemble`} loading="lazy" onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} onError={() => setRatio(0)} className={PHOTO_CADREE} />
      {([0, 1] as const).map((i) => <Plus key={i} produit={produits[i]} style={place(i)} className={classes('transform-[scale(.893)]', points && ratio === undefined && 'opacity-0')} />)}
    </div>
  );
}

/** Sans photo du duo : celles des deux articles, entières, pour ne jamais couper une tête. */
const DeuxPhotos = ({ duo }: { duo: Duo }) => (
  <div className="absolute inset-0 flex items-center justify-center gap-[3cqw]" style={{ containerType: 'size' }}>
    {duo.produits.map((p, i) => (
      <div key={p.id} className={classes('relative aspect-3/4 w-[min(45.5cqw,66cqh)] shrink-0', i ? 'translate-y-[4cqh]' : '-translate-y-[4cqh]')}>
        <img src={p.photos[0]!.url} alt={p.photos[0]!.alt} loading="lazy" className="size-full object-cover object-top" />
        <Plus produit={p} style={{ left: '50%', top: '60%' }} />
      </div>
    ))}
  </div>
);

const Plus = ({ produit: p, style, className }: { produit: ProduitCarte; style: CSSProperties; className?: string }) => (
  <Link to={`/produit/${p.slug}`} aria-label={`Voir ${p.nom}`} style={style} className={classes('absolute z-2 -m-[22px] grid size-touche place-items-center rounded-full bg-blanc text-[26px] leading-none text-vif shadow-[0_0_0_7px_#ffffff66] transition-transform duration-200 ease-doux hover:scale-110', className)}>+</Link>
);

const Ligne = ({ produit: p }: { produit: ProduitCarte }) => (
  <li>
    <Link to={`/produit/${p.slug}`} className="flex justify-between gap-x-4 gap-y-1 border-b border-noir/13 py-4 hover:text-vif min-[861px]:max-[1180px]:flex-col">
      <b>{p.nom}</b>
      <Prix produit={p} className="justify-end text-noir min-[861px]:max-[1180px]:max-w-[calc(100%-150px)] min-[861px]:max-[1180px]:justify-start" />
    </Link>
  </li>
);
