import type { PageProduits, ProduitCarte } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { classes, EcranErreur } from '../../ui';
import { CarteProduit } from '../composants/CarteProduit';
import { estFini } from '../composants/Prix';
import { entree } from '../composants/entree';
import { Titre } from '../composants/Titre';

const NOMBRE = 8;
const GRILLE = 'relative grid grid-cols-2 gap-x-2.5 gap-y-[26px] min-[861px]:grid-cols-4 min-[861px]:gap-x-4 min-[861px]:gap-y-[34px]';
const PREMIERE = 'col-span-2 row-span-2';
const PHOTO_PREMIERE = 'aspect-4/5 min-[861px]:aspect-auto min-[861px]:flex-1';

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
      <div className="page">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <Titre lignes={['Vient d’arriver']} />
          <Link to="/boutique?tri=nouveautes" className="py-2.5 font-semibold underline decoration-ruban decoration-3 underline-offset-7">Tout voir</Link>
        </div>
        {isPending ? <Attente />
          : error ? <EcranErreur message={error.message} reessayer={() => void refetch()} />
            : !produits?.length ? <p className="py-12 text-xl">{data?.total ? 'Tout est vendu pour le moment.' : 'Les premiers articles arrivent bientôt.'}</p>
              : (
                <ul data-ruban="grille" className={GRILLE}>
                  {produits.map((p, i) => <Nouveaute key={p.id} produit={p} premiere={i === 0} />)}
                  {/* Avec 8 articles, il reste une place dans la grille. */}
                  {produits.length === NOMBRE && (
                    <li className="grid">
                      <Link to="/boutique" className="grid min-h-40 place-items-center bg-voile p-4 text-center font-titre text-moyen text-balance hover:text-vif">Voir toute la collection</Link>
                    </li>
                  )}
                </ul>
              )}
      </div>
    </section>
  );
}

function Nouveaute({ produit: p, premiere }: { produit: ProduitCarte; premiere: boolean }) {
  const [cachee] = useState(() => !decouverts.has(p.id));
  useEffect(() => () => { decouverts.add(p.id); }, [p.id]);
  return (
    <li ref={cachee ? entree : undefined} className={classes('grid', cachee && 'cabine', premiere && PREMIERE)}>
      <CarteProduit produit={p} classePhoto={premiere ? PHOTO_PREMIERE : undefined} />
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
