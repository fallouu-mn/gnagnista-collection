import type { PageProduits, ProduitCarte } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { classes, EcranErreur } from '../../ui';
import { CarteProduit } from '../composants/CarteProduit';
import { estFini } from '../composants/Prix';
import { guetter } from '../composants/entree';
import { Titre } from '../composants/Titre';

const NOMBRE = 8;
const GRILLE = 'relative grid grid-cols-2 gap-x-2.5 gap-y-[26px] min-[861px]:grid-cols-4 min-[861px]:gap-x-4 min-[861px]:gap-y-[34px]';
const PREMIERE = 'col-span-2 row-span-2';
const PHOTO_PREMIERE = 'aspect-3/4 min-[861px]:aspect-auto min-[861px]:flex-1';

/** Selon le nombre d'articles, la place qui reste au bout de la grille, prise par « Voir toute la collection » : sur téléphone (2 colonnes), puis sur ordinateur (4). Avec 5 articles, tout est plein. */
const RESTE: Record<number, string> = {
  1: 'hidden min-[861px]:grid min-[861px]:col-span-2 min-[861px]:row-span-2',
  2: 'grid min-[861px]:hidden',
  3: 'hidden min-[861px]:grid min-[861px]:col-span-2',
  4: 'grid',
  6: 'grid min-[861px]:col-span-3',
  7: 'hidden min-[861px]:grid min-[861px]:col-span-2',
  8: 'grid',
};
/** À moins de quatre articles, ceux d'à côté ne donnent plus sa hauteur à la grande photo : elle garde sa forme. */
const PEU = 3;

/** Le rideau attend la photo, mais pas plus longtemps que ça. */
const PATIENCE = 4000;

const enStock = (page: PageProduits): PageProduits => ({ ...page, produits: page.produits.filter((p) => !estFini(p)) });
/** Les derniers articles encore en stock : l'accueil ne montre jamais un article « Sold out ». */
export const useNouveautes = () => useQuery({ ...requetes.produits({ tri: 'nouveautes' }), select: enStock });

/** Les articles déjà découverts : en revenant d'une fiche, la photo ne repasse pas derrière un rideau. */
const decouverts = new Set<string>();

export function Nouveautes() {
  const { data, isPending, error, refetch } = useNouveautes();
  const produits = data?.produits.slice(0, NOMBRE);
  return (
    <section data-ruban="debut" className="relative py-[clamp(72px,10vw,150px)]">
      <div data-ruban="articles" className="page">
        {/* Le ruban se cale sur cette ligne : elle est là même sans article. */}
        <div data-ruban="grille" className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <Titre lignes={['Vient d’arriver']} />
          <Link to="/boutique?tri=nouveautes" className="py-2.5 font-semibold underline decoration-ruban decoration-3 underline-offset-7">Tout voir</Link>
        </div>
        {isPending ? <Attente />
          : error && !data ? <EcranErreur message={error.message} reessayer={() => void refetch()} />
            : !produits?.length ? <p className="py-12 text-xl">{data?.total ? 'Tout est vendu pour le moment.' : 'Les premiers articles arrivent bientôt.'}</p>
              : (
                <ul className={classes(GRILLE, produits.length === PEU && 'min-[861px]:grid-rows-[auto_1fr]')}>
                  {produits.map((p, i) => <Nouveaute key={p.id} produit={p} premiere={i === 0} nombre={produits.length} />)}
                  {RESTE[produits.length] && (
                    <li className={RESTE[produits.length]}>
                      <Link to="/boutique" className="grid min-h-40 place-items-center bg-voile p-4 text-center font-titre text-moyen text-balance hover:text-vif">Voir toute la collection</Link>
                    </li>
                  )}
                </ul>
              )}
      </div>
    </section>
  );
}

function Nouveaute({ produit: p, premiere, nombre }: { produit: ProduitCarte; premiere: boolean; nombre: number }) {
  const [cachee] = useState(() => !decouverts.has(p.id));
  /** Le rideau monte quand l'article arrive à l'écran et que sa photo est prête. Une photo qui manque ou qui tarde ne le bloque pas. */
  const rideau = useCallback((li: HTMLElement | null) => {
    if (!li) return;
    return guetter(li, () => {
      const lever = () => { li.setAttribute('data-dedans', ''); decouverts.add(p.id); };
      const photo = li.querySelector<HTMLImageElement>('[data-photo]');
      if (!photo) { lever(); return; }
      setTimeout(lever, PATIENCE);
      photo.decode().then(lever, lever);
    });
  }, [p.id]);
  // Deux articles : deux grandes photos côte à côte sur ordinateur.
  const grande = premiere ? PREMIERE : nombre === 2 && 'min-[861px]:col-span-2 min-[861px]:row-span-2';
  return (
    <li ref={cachee ? rideau : undefined} className={classes('grid', cachee && 'cabine', grande)}>
      <CarteProduit produit={p} classePhoto={premiere && nombre > PEU ? PHOTO_PREMIERE : undefined} />
    </li>
  );
}

function Attente() {
  return (
    <div role="status" className={GRILLE}>
      <span className="sr-only">Chargement des articles…</span>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} aria-hidden="true" className={classes('flex flex-col', !i && PREMIERE)}>
          <div className={classes('satin bg-voile', i ? 'aspect-3/4' : PHOTO_PREMIERE)} /><div className="mt-3 h-4 w-3/4 bg-voile" /><div className="mt-2 h-4 w-1/2 bg-voile" />
        </div>
      ))}
    </div>
  );
}
