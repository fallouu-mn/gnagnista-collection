import type { PageProduits } from '@gnagnista/shared';
import { useQueries, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { Bouton, BoutonLien, DOUX, EcranErreur, GroupePuces, Puce } from '../../ui';
import { CarteProduit } from '../composants/CarteProduit';
import { DessinPanier, DessinRecherche, PageVide } from '../dessins/Dessins';
import { Titre } from '../composants/Titre';
import { noter, noterRecherche } from '../visites/visites';
import { avecFiltre, type CleFiltre, lireFiltres, NOM_FILTRE, nombreActifs } from './filtres';
import { PanneauFiltres } from './PanneauFiltres';
import { Recherche } from './Recherche';

const GRILLE = 'grid grid-cols-2 gap-x-2.5 gap-y-[26px] min-[861px]:grid-cols-3 min-[861px]:gap-x-4 min-[861px]:gap-y-[34px]';

/** Les pages déjà demandées se suivent dans la même grille. */
const assembler = (pages: UseQueryResult<PageProduits>[]) => {
  const lues = pages.flatMap((p) => p.data ?? []);
  return {
    // Un article ajouté entre deux pages peut apparaître deux fois : on garde le premier.
    produits: [...new Map(lues.flatMap((p) => p.produits).map((p) => [p.id, p])).values()],
    total: lues[0]?.total, pages: lues[0]?.pages ?? 1,
    premiere: pages[0]!, suiteEnCours: pages.slice(1).some((p) => p.isPending || p.isPlaceholderData), suiteRatee: pages.slice(1).find((p) => p.isError),
  };
};

/** /boutique et /promos : la même page, avec ou sans les seuls articles en promo. */
export function Catalogue({ titre, promo }: { titre: string; promo: boolean }) {
  const [adresse, setAdresse] = useSearchParams();
  const [panneau, setPanneau] = useState(false);
  const reduit = useReducedMotion();
  const filtres = lireFiltres(adresse);
  const { pages, ...criteres } = filtres;
  const base = { ...criteres, ...(promo && { promo: true }) };
  const { data: categories, isPending: categoriesEnAttente } = useQuery({ ...requetes.categories(), enabled: !promo });
  const liste = useQueries({ queries: Array.from({ length: pages }, (_, i) => requetes.produits({ ...base, page: i + 1 })), combine: assembler });

  // Deux changements rapprochés partent chacun du dernier demandé, pas de l'adresse encore affichée.
  const demandee = useRef(adresse);
  useEffect(() => { demandee.current = adresse; }, [adresse]);
  const aller = (suite: URLSearchParams) => {
    demandee.current = suite;
    setAdresse(suite, { replace: true, preventScrollReset: true });
  };
  const changer = (cle: CleFiltre, valeur: string | null) => {
    if (cle === 'q') noterRecherche(valeur ?? '');
    else if (valeur && cle !== 'page') noter('FILTRE', { detail: `${NOM_FILTRE[cle]} : ${valeur}` });
    aller(avecFiltre(demandee.current, cle, valeur));
  };
  const effacer = () => aller(new URLSearchParams());
  const actifs = nombreActifs(filtres);
  const categorie = categories?.find((c) => c.slug === filtres.categorie);
  const { produits, total, premiere } = liste;

  return (
    <section className="page min-h-svh pt-[calc(12px+clamp(34px,5vw,70px))] pb-[90px] tablette:pt-[clamp(34px,5vw,70px)]">
      <title>{`${categorie ? categorie.nom : titre} | Gnagnista Collection`}</title>
      <Titre niveau="h1" lignes={[titre]} className="text-geant" />
      <div className="mt-[30px] mb-[34px] flex flex-wrap items-center gap-x-7 gap-y-3">
        <Recherche valeur={filtres.q ?? ''} chercher={(t) => changer('q', t || null)} />
        <div className="flex flex-wrap gap-2.5">
          {!promo && categories && (
            <GroupePuces nom="Catégories">
              <Puce active={!filtres.categorie} onClick={() => changer('categorie', null)}>Tout</Puce>
              {categories.map((c) => (
                <Puce key={c.id} active={c.slug === filtres.categorie} onClick={() => changer('categorie', c.slug)}>{c.nom}{c.nombre === 0 && <small className="ml-1.5 text-[13px] font-normal">Bientôt</small>}</Puce>
              ))}
            </GroupePuces>
          )}
          {/* La place des boutons est prise dès le départ : la grille ne descend pas quand ils arrivent. */}
          {!promo && categoriesEnAttente && (
            <div aria-hidden="true" className="flex flex-wrap gap-2.5">
              {['w-[68px]', 'w-[118px]', 'w-[88px]', 'w-[136px]'].map((largeur) => <span key={largeur} className={`h-touche rounded-full bg-voile ${largeur}`} />)}
            </div>
          )}
          <button type="button" onClick={() => setPanneau(true)} className="min-h-touche px-1 font-semibold underline decoration-ruban decoration-3 underline-offset-7">Filtrer et trier{actifs > 0 && ` (${actifs})`}</button>
        </div>
      </div>

      <p role="status" className="sr-only">{total === undefined ? '' : total === 0 ? 'Aucun article' : `${total} article${total > 1 ? 's' : ''}`}</p>
      {premiere.isPending ? <Attente />
        : premiere.isError ? <EcranErreur message={premiere.error.message} reessayer={() => void premiere.refetch()} />
          : produits.length === 0 ? <Vide promo={promo} filtre={adresse.size > 0} categorie={categorie?.nombre === 0 ? categorie.nom : undefined} effacer={effacer} />
            : (
              <ul className={GRILLE}>
                <AnimatePresence initial={false}>
                  {produits.map((p, i) => (
                    <motion.li key={p.id} layout="position" initial={reduit ? false : { y: 60, clipPath: 'inset(100% 0 0)' }} animate={{ y: 0, clipPath: 'inset(0% 0 0)' }} transition={{ duration: 0.45, ease: DOUX }}>
                      <CarteProduit produit={p} tot={i < 4} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
      {(liste.pages > pages || liste.suiteEnCours || liste.suiteRatee) && (
        <div className="mt-12 grid justify-items-center gap-3">
          {liste.suiteRatee && <p role="alert">{liste.suiteRatee.error?.message}</p>}
          <Bouton variante="contour" enCours={liste.suiteEnCours} onClick={() => (liste.suiteRatee ? void liste.suiteRatee.refetch() : changer('page', String(pages + 1)))}>{liste.suiteRatee ? 'Réessayer' : 'Voir plus d’articles'}</Bouton>
        </div>
      )}
      <PanneauFiltres ouvert={panneau} fermer={() => setPanneau(false)} filtres={filtres} changer={changer} effacer={effacer} total={total} />
    </section>
  );
}

/** La forme des cartes, le temps que les articles arrivent. */
export function Attente({ nombre = 6 }: { nombre?: number }) {
  return (
    <div role="status" className={GRILLE}>
      <span className="sr-only">Chargement des articles…</span>
      {Array.from({ length: nombre }, (_, i) => (
        <div key={i} aria-hidden="true"><div className="satin aspect-3/4 bg-voile" /><div className="mt-3 h-4 w-3/4 bg-voile" /><div className="mt-2 h-4 w-1/2 bg-voile" /></div>
      ))}
    </div>
  );
}

function Vide({ promo, filtre, categorie, effacer }: { promo: boolean; filtre: boolean; categorie?: string; effacer: () => void }) {
  return (
    <PageVide
      dessin={filtre ? <DessinRecherche className="h-[132px]" /> : <DessinPanier className="h-[128px]" />} className="py-9 tablette:py-[50px]"
      suite={filtre ? <Bouton variante="noir" onClick={effacer}>Voir tous les articles</Bouton> : promo && <BoutonLien to="/boutique" variante="noir">Voir la boutique</BoutonLien>}
    >
      {categorie ? `Les premiers articles de la catégorie ${categorie} arrivent bientôt.`
        : filtre ? 'Aucun article trouvé. Essayez un autre mot, ou retirez un filtre.'
          : promo ? 'Il n’y a pas de promo en ce moment.' : 'Les premiers articles arrivent bientôt.'}
    </PageVide>
  );
}
