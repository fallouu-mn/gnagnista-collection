import { useQuery } from '@tanstack/react-query';
import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { classes } from '../../ui';

/** Largeur moyenne d'une lettre du titre, en parts de sa taille. */
const LETTRE = 0.545;

/** Largeur de la photo : 3/4 de sa hauteur. */
const PHOTO = 'max(63px, min(9.75vw, 132px))';
/** Largeur de la pastille « Bientôt ». */
const PASTILLE = '82px';

/** La taille qui laisse sa place à la pastille et à la photo, pour le mot le plus long de toutes les lignes. */
const tailleQuiTient = (lignes: { nom: string; cote: string }[]): string =>
  `min(${lignes.map(({ nom, cote }) => `(100cqw - 20px - (${cote})) / ${(Math.max(...nom.split(/\s+/).map((mot) => mot.length)) * LETTRE).toFixed(2)}`).join(', ')})`;

/** Une ligne par catégorie, avec la photo choisie par la vendeuse. Jamais celle d'un article : sans photo, le nom reste seul. Vide, la ligne dit « Bientôt ». */
export function Categories() {
  const { data: categories } = useQuery(requetes.categories());
  if (!categories?.length) return null;
  const tailles = {
    '--petit': tailleQuiTient(categories.map((c) => ({ nom: c.nom, cote: c.image ? PHOTO : c.nombre ? '0px' : PASTILLE }))),
    '--grand': tailleQuiTient(categories.map((c) => ({ nom: c.nom, cote: [c.image && PHOTO, c.nombre === 0 && PASTILLE, c.image && c.nombre === 0 && '20px'].filter(Boolean).join(' + ') || '0px' }))),
  } as CSSProperties;
  return (
    <section aria-label="Catégories" className="relative bg-noir py-[clamp(64px,9vw,130px)] text-blanc">
      <div className="page">
        <ul className="@container" style={tailles}>
          {categories.map((c) => (
            <li key={c.id}>
              {/* La hauteur est celle de la photo, même sans photo : les lignes restent régulières. */}
              <Link to={`/boutique?categorie=${encodeURIComponent(c.slug)}`} className="group grid min-h-[calc(clamp(84px,13vw,176px)+29px)] grid-cols-[1fr_auto] items-center gap-5 overflow-clip border-t border-blanc/24 py-3.5 focus-visible:outline-offset-[-3px] focus-visible:outline-blanc">
                <span className="font-titre text-[length:min(clamp(42px,14vw,110px),var(--petit))] leading-[1.05] transition-[transform,color] duration-500 ease-doux min-[861px]:text-[length:min(clamp(46px,11vw,150px),var(--grand))] pointer-fine:group-hover:translate-x-6 pointer-fine:group-hover:text-ruban">{c.nom}</span>
                {(c.image || c.nombre === 0) && (
                  <span className="relative flex items-center gap-5">
                    {/* Sur téléphone, « Bientôt » se pose sur le bas de la photo : le nom garde sa place. */}
                    {c.nombre === 0 && <span className={classes('bg-ruban font-semibold text-noir', c.image ? 'max-[860px]:absolute max-[860px]:inset-x-0 max-[860px]:bottom-0 max-[860px]:py-1 max-[860px]:text-center max-[860px]:text-[13px] max-[860px]:leading-none min-[861px]:rounded-full min-[861px]:px-3.5 min-[861px]:py-1.5' : 'rounded-full px-3.5 py-1.5 leading-[normal]')}>Bientôt</span>}
                    {c.image && <img src={c.image} alt="" loading="lazy" className="h-[clamp(84px,13vw,176px)] w-auto aspect-3/4 object-cover" />}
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
