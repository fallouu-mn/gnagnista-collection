import { fcfa, type ProduitAdmin } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { Link, useLocation } from 'react-router';
import { BoutonLien, cite, DOUX } from '../../ui';
import { Attente, Vide } from '../composants/Attente';
import { Etiquette, Ligne, Liste } from '../composants/Ligne';
import { LIEN, Page } from '../composants/Page';
import { Recherche } from '../composants/Recherche';
import { useFiltres } from '../composants/useFiltres';
import { requetes } from '../donnees';
import { chercher, corbeille, couverture, enPromo, estFini, horsCorbeille, prixDe, reductionDe, stockTotal } from './calculs';
import { useGestes } from './useGestes';

export function Produits() {
  const produits = useQuery(requetes.produits());
  const { data: categories = [] } = useQuery(requetes.categories());
  const [filtres, regler] = useFiltres();
  const mots = filtres.get('q') ?? '';
  // Donné par la fiche : l'article publié glisse à sa place.
  const publie = (useLocation().state as { publie?: string } | null)?.publie;
  const nomCategorie = (id: string) => categories.find((c) => c.id === id)?.nom ?? '';

  return (
    <Page titre="Produits" actions={<BoutonLien to="/admin/produits/nouveau">Ajouter un produit</BoutonLien>}>
      <Attente requete={produits}>
        {(tous) => {
          const visibles = horsCorbeille(tous);
          const trouves = chercher(visibles, mots, nomCategorie);
          const jetes = corbeille(tous).length;
          return (
            <>
              {visibles.length > 0 && <Recherche nom="Chercher un produit" valeur={mots} changer={(q) => regler('q', q)} />}
              {visibles.length === 0 && <Vide>Votre boutique est vide. Ajoutez votre premier produit : trois photos suffisent pour commencer.</Vide>}
              {visibles.length > 0 && trouves.length === 0 && <Vide>Aucun produit trouvé pour {cite(mots)}.</Vide>}
              <Liste>
                {trouves.map((p) => p.id === publie
                  ? <motion.div key={p.id} initial={{ x: '-100%' }} animate={{ x: 0 }} transition={{ duration: 0.55, ease: DOUX }}><LigneProduit p={p} /></motion.div>
                  : <LigneProduit key={p.id} p={p} />)}
              </Liste>
              <div className="mt-5 flex flex-wrap gap-x-7">
                {visibles.length > 0 && <Link to="/admin/promos" className={LIEN}>Mettre en promo</Link>}
                {jetes > 0 && <Link to="/admin/produits/corbeille" className={LIEN}>Corbeille ({jetes})</Link>}
              </div>
            </>
          );
        }}
      </Attente>
    </Page>
  );
}

function LigneProduit({ p }: { p: ProduitAdmin }) {
  const promo = enPromo(p);
  const stock = stockTotal(p);
  const fini = estFini(p);
  return (
    <Ligne
      vers={`/admin/produits/${p.id}`} image={couverture(p)} titre={p.nom}
      details={[`${fcfa(prixDe(p))}${promo ? ' en promo' : ''}`, stock ? `${stock} en stock` : 'Plus aucune pièce']}
      fin={p.statut === 'MASQUE' ? <Etiquette ton="gris">Masqué</Etiquette> : p.statut === 'BROUILLON' ? <Etiquette ton="gris">Brouillon</Etiquette> : fini ? <Etiquette ton="noir"><span lang="en">Sold out</span></Etiquette> : promo && <Etiquette>−{reductionDe(p)} %</Etiquette>}
      actions={fini && <GestesFini p={p} />}
    />
  );
}

/** Un article « Sold out » se règle depuis la liste. Masquer et supprimer s'annulent dans leur message. */
function GestesFini({ p }: { p: ProduitAdmin }) {
  const { changerStatut, supprimer, enCours } = useGestes();
  return (
    <>
      <Link to={`/admin/produits/${p.id}`} aria-label={`Remettre du stock : ${p.nom}`} className={LIEN}>Remettre du stock</Link>
      <button type="button" disabled={enCours} aria-label={`Masquer : ${p.nom}`} onClick={() => changerStatut({ p, vers: 'MASQUE' })} className={LIEN}>Masquer</button>
      <button type="button" disabled={enCours} aria-label={`Supprimer : ${p.nom}`} onClick={() => supprimer(p)} className={`${LIEN} text-erreur`}>Supprimer</button>
    </>
  );
}
