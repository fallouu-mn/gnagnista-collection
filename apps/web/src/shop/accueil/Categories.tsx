import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { useNouveautes } from './Nouveautes';

/** Une ligne par catégorie, avec ses dernières photos. Vide, elle dit « Bientôt ». */
export function Categories() {
  const { data: categories } = useQuery(requetes.categories());
  const produits = useNouveautes().data?.produits ?? [];
  if (!categories?.length) return null;
  return (
    <section aria-label="Catégories" className="relative bg-noir py-[clamp(64px,9vw,130px)] text-blanc">
      <ul className="page">
        {categories.map((c) => {
          const photos = [...new Set([c.image, ...produits.filter((p) => p.categorie.slug === c.slug).map((p) => p.photos[0]?.url)].flatMap((u) => u || []))].slice(0, 3);
          return (
            <li key={c.id}>
              <Link to={`/boutique?categorie=${encodeURIComponent(c.slug)}`} className="group grid grid-cols-[1fr_auto] items-center gap-5 overflow-clip border-t border-blanc/24 py-3.5 focus-visible:outline-offset-[-3px] focus-visible:outline-blanc">
                <span className="font-titre text-[clamp(42px,14vw,110px)] leading-[1.05] transition-[transform,color] duration-500 ease-doux min-[861px]:text-[clamp(46px,11vw,150px)] pointer-fine:group-hover:translate-x-6 pointer-fine:group-hover:text-ruban">{c.nom}</span>
                {c.nombre === 0
                  ? <span className="rounded-full bg-ruban px-3.5 py-1.5 font-semibold text-noir">Bientôt</span>
                  : (
                    <span className="flex h-[clamp(84px,13vw,176px)] gap-1.5">
                      {photos.map((url, i) => <img key={url} src={url} alt="" loading="lazy" className={`aspect-3/4 h-full w-auto object-cover ${i ? 'max-[860px]:hidden' : ''}`} />)}
                    </span>
                  )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
