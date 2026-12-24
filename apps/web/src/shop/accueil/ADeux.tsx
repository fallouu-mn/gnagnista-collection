import type { ProduitCarte } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { classes, GroupePuces, Puce } from '../../ui';
import { Prix } from '../composants/Prix';
import { Titre } from '../composants/Titre';

/** Les deux photos à deux, et les articles qu'on y voit, avec leur place sur la photo. Un duo sans ses deux articles en ligne reste caché. */
const DUOS = [
  { photo: '/photos/duo1.jpg', nom: 'Rouge et marine', articles: [{ slug: 'ensemble-sira-rouge', x: '25%', y: '42%' }, { slug: 'ensemble-sira-marine', x: '70%', y: '40%' }] },
  { photo: '/photos/duo2.jpg', nom: 'Jaune et cacao', articles: [{ slug: 'ensemble-mame-jaune', x: '24%', y: '44%' }, { slug: 'ensemble-mame-cacao', x: '76%', y: '44%' }] },
];

export function ADeux() {
  const { data } = useQuery(requetes.produits({ categorie: 'ensembles', tri: 'nouveautes' }));
  const [choisi, setChoisi] = useState(0);
  const duos = DUOS.flatMap((d) => {
    const articles = d.articles.flatMap((a) => (data?.produits ?? []).filter((p) => p.slug === a.slug).map((produit) => ({ ...a, produit })));
    return articles.length === 2 ? [{ ...d, articles }] : [];
  });
  const duo = duos[choisi] ?? duos[0];
  if (!duo) return null;
  return (
    <section className="relative grid items-stretch bg-voile min-[861px]:grid-cols-[1.1fr_1fr]">
      <div className="relative aspect-[1/1.12] overflow-clip min-[861px]:aspect-auto min-[861px]:min-h-[min(92vh,820px)]">
        <div data-profondeur=".06" className="absolute inset-0 scale-112">
          {duos.map((d) => <img key={d.photo} src={d.photo} alt={d === duo ? `Deux amies en ${d.nom.toLowerCase()}` : ''} loading="lazy" className={classes('absolute inset-0 size-full object-cover object-[50%_20%] transition-[clip-path] duration-600 ease-doux', d === duo ? 'z-1 [clip-path:inset(0)]' : '[clip-path:inset(0_0_100%_0)]')} />)}
        </div>
        {duo.articles.map(({ produit: p, x, y }) => (
          <Link key={p.id} to={`/produit/${p.slug}`} aria-label={`Voir ${p.nom}`} style={{ left: x, top: y }} className="absolute z-2 -m-[22px] grid size-touche place-items-center rounded-full bg-blanc text-[26px] leading-none text-vif shadow-[0_0_0_7px_#ffffff66] transition-transform duration-200 ease-doux hover:scale-110">+</Link>
        ))}
      </div>
      <div className="flex flex-col items-start justify-center gap-[22px] px-bord py-[clamp(40px,6vw,96px)]">
        <Titre lignes={['À porter', 'à deux']} />
        <p className="max-w-[44ch]">Même coupe, deux couleurs. Choisissez la vôtre, et celle de votre amie.</p>
        {duos.length > 1 && (
          <GroupePuces nom="Les duos">{duos.map((d, i) => <Puce key={d.nom} active={d === duo} onClick={() => setChoisi(i)}>{d.nom}</Puce>)}</GroupePuces>
        )}
        <ul className="w-full max-w-[480px]">{duo.articles.map(({ produit }) => <Ligne key={produit.id} produit={produit} />)}</ul>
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
