import { detailTaille, fcfa, type ProduitAdmin } from '@gnagnista/shared';
import { Link, Navigate, useParams } from 'react-router';
import { Bouton, BoutonLien, cite, classes, Icone } from '../../ui';
import { Attente } from '../composants/Attente';
import { BoutonSupprimer } from '../composants/BoutonSupprimer';
import { Etiquette, Vignette } from '../composants/Ligne';
import { LIEN, Page } from '../composants/Page';
import { useProduit } from '../donnees';
import { pluriel } from '../outils';
import { couverture, enPromo, estFini, nomTaille, prixDe, reductionDe, stockTotal } from './calculs';
import { useGestes, useStock } from './useGestes';

/** Un article : son stock d'abord, puis tout ce qu'on peut en faire. */
export function Produit() {
  const { id } = useParams();
  const produit = useProduit(id);
  return (
    <Page titre="Stock" parent="/admin/produits">
      <Attente requete={produit}>
        {(p) => {
          if (!p) return <p className="py-7">Cet article n’existe plus. <Link to="/admin/produits" className={LIEN}>Voir vos produits</Link></p>;
          return p.statut === 'ARCHIVE' ? <Navigate to="/admin/produits/corbeille" replace /> : <Contenu p={p} />;
        }}
      </Attente>
    </Page>
  );
}

function Contenu({ p }: { p: ProduitAdmin }) {
  const { changerStatut, dupliquer, supprimer, enCours } = useGestes();
  const enLigne = p.statut === 'EN_LIGNE';
  return (
    <div className="mx-auto max-w-[620px]">
      <div className="flex items-center gap-3.5 border-b border-noir/11 py-3.5">
        <Vignette src={couverture(p)} />
        <div className="flex-1">
          <h2 className="font-texte text-base leading-normal font-bold">{p.nom}</h2>
          <p className="text-note text-doux">{fcfa(prixDe(p))}{enPromo(p) && `, promo de −${reductionDe(p)} %`}</p>
          <p className="text-note text-doux">{pluriel(stockTotal(p), 'pièce')} en tout</p>
        </div>
        {!enLigne && <Etiquette ton="gris">{p.statut === 'MASQUE' ? 'Masqué' : 'Brouillon'}</Etiquette>}
        {estFini(p) && <Etiquette ton="noir"><span lang="en">Sold out</span></Etiquette>}
      </div>

      <Stock p={p} />

      <div className="mt-6 grid gap-2.5 tablette:grid-cols-2">
        <BoutonLien to="modifier" relative="path" variante="noir">Modifier la fiche</BoutonLien>
        <Bouton variante={enLigne ? 'contour' : 'vif'} disabled={enCours} onClick={() => changerStatut({ p, vers: enLigne ? 'MASQUE' : 'EN_LIGNE' })}>
          {enLigne ? 'Masquer de la boutique' : p.statut === 'MASQUE' ? 'Remettre en ligne' : 'Publier'}
        </Bouton>
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-x-7">
        <button type="button" disabled={enCours} onClick={() => dupliquer(p)} className={LIEN}>Dupliquer</button>
        {enLigne && <Link to={`/produit/${p.slug}`} className={LIEN}>Voir dans la boutique</Link>}
      </div>
      <BoutonSupprimer enCours={enCours} onClick={() => supprimer(p)}>Supprimer ce produit</BoutonSupprimer>
    </div>
  );
}

function Stock({ p }: { p: ProduitAdmin }) {
  const changer = useStock();
  if (p.variantes.length === 0) return <p className="py-6">Aucune taille pour le moment. Ajoutez-en dans la fiche.</p>;
  return (
    <>
      <ul>
        {p.variantes.map((v) => {
          const nom = detailTaille(nomTaille(p, v));
          const vide = v.stock === 0;
          return (
            <li key={v.id} className="flex items-center gap-3 border-b border-noir/11 py-3">
              <b className="min-w-0 flex-1 text-[19px] wrap-break-word">{nomTaille(p, v)}{vide && <span className="block text-note font-medium text-doux">Épuisée</span>}</b>
              <button type="button" aria-label={`Vendu : une pièce en moins, ${nom}`} aria-disabled={vide || undefined} onClick={() => { if (!vide) changer({ produit: p, varianteId: v.id, nom, changement: -1 }); }} className={classes('min-h-[52px] rounded-full bg-voile px-[22px] font-semibold', vide && 'opacity-40')}>Vendu</button>
              <output aria-live="polite" aria-label={`Stock, ${nom}`} className="min-w-[34px] text-center text-[21px] font-bold tabular-nums">{v.stock}</output>
              <button type="button" aria-label={`Ajouter une pièce, ${nom}`} onClick={() => changer({ produit: p, varianteId: v.id, nom, changement: 1 })} className="grid size-[52px] place-items-center rounded-full bg-voile"><Icone nom="plus" /></button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3.5 text-note text-doux">Vous avez vendu une pièce hors du site ? Touchez {cite('Vendu')} une fois.</p>
    </>
  );
}
