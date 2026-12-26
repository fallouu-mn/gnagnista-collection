import { useQuery } from '@tanstack/react-query';
import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { useNouveautes } from './Nouveautes';

/** Largeur moyenne d'une lettre du titre, en parts de sa taille. */
const LETTRE = 0.545;

/** Largeur d'une photo de la ligne : 3/4 de sa hauteur. */
const PHOTO = 'max(63px, min(9.75vw, 132px))';

/** La taille qui laisse sa place à la pastille ou aux photos, pour le mot le plus long de toutes les lignes. */
const tailleQuiTient = (lignes: { nom: string; cote: string }[]): string =>
  `min(${lignes.map(({ nom, cote }) => `(100cqw - 20px - ${cote}) / ${(Math.max(...nom.split(/\s+/).map((mot) => mot.length)) * LETTRE).toFixed(2)}`).join(', ')})`;

/** Une ligne par catégorie, avec ses dernières photos. Vide, elle dit « Bientôt ». */
export function Categories() {
  const { data: categories } = useQuery(requetes.categories());
  const produits = useNouveautes().data?.produits ?? [];
  if (!categories?.length) return null;
  const lignes = categories.map((c) => ({ ...c, photos: [...new Set([c.image, ...produits.filter((p) => p.categorie.slug === c.slug).map((p) => p.photos[0]?.url)].flatMap((u) => u || []))].slice(0, 3) }));
  const tailles = {
    '--petit': tailleQuiTient(lignes.map((c) => ({ nom: c.nom, cote: c.nombre === 0 ? '82px' : PHOTO }))),
    '--grand': tailleQuiTient(lignes.map((c) => ({ nom: c.nom, cote: c.nombre === 0 ? '82px' : `${c.photos.length} * (${PHOTO} + 6px)` }))),
  } as CSSProperties;
  return (
    <section aria-label="Catégories" className="relative bg-noir py-[clamp(64px,9vw,130px)] text-blanc">
      <div className="page">
        <ul className="@container" style={tailles}>
          {lignes.map(({ photos, ...c }) => (
            <li key={c.id}>
              <Link to={`/boutique?categorie=${encodeURIComponent(c.slug)}`} className="group grid grid-cols-[1fr_auto] items-center gap-5 overflow-clip border-t border-blanc/24 py-3.5 focus-visible:outline-offset-[-3px] focus-visible:outline-blanc">
                <span className="font-titre text-[length:min(clamp(42px,14vw,110px),var(--petit))] leading-[1.05] transition-[transform,color] duration-500 ease-doux min-[861px]:text-[length:min(clamp(46px,11vw,150px),var(--grand))] pointer-fine:group-hover:translate-x-6 pointer-fine:group-hover:text-ruban">{c.nom}</span>
                {c.nombre === 0
                  ? <span className="rounded-full bg-ruban px-3.5 py-1.5 leading-[normal] font-semibold text-noir">Bientôt</span>
                  : (
                    <span className="flex h-[clamp(84px,13vw,176px)] gap-1.5">
                      {photos.map((url, i) => <img key={url} src={url} alt="" loading="lazy" className={`aspect-3/4 h-full w-auto object-cover ${i ? 'max-[860px]:hidden' : ''}`} />)}
                    </span>
                  )}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
