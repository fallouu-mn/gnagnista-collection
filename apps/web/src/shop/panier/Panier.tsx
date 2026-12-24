import { BoutonLien, EcranErreur, Panneau } from '../../ui';
import { ListeArticles } from './ListeArticles';
import { useLignes } from './lignes';
import { Total } from './Total';
import { fermerPanier, usePanier, useTiroir } from './store';

export function Panier() {
  const ouvert = useTiroir((s) => s.ouvert);
  const vide = usePanier((s) => s.lignes.length === 0);
  return (
    <Panneau ouvert={ouvert} fermer={fermerPanier} titre="Votre panier" pied={!vide && <Pied />}>
      {vide ? (
        <>
          <p className="mb-[22px]">Il est vide pour l’instant.</p>
          <BoutonLien to="/boutique" onClick={fermerPanier}>Voir la collection</BoutonLien>
        </>
      ) : <Contenu />}
    </Panneau>
  );
}

function Contenu() {
  const panier = useLignes();
  if (panier.erreur) return <EcranErreur message={`${panier.erreur.message} Votre panier est conservé.`} reessayer={panier.reessayer} />;
  if (panier.enAttente) return <p role="status" className="py-8 text-doux">Vérification des prix…</p>;
  return <ListeArticles panier={panier} notes={{}} />;
}

function Pied() {
  const { total, enAttente, erreur } = useLignes();
  if (enAttente || erreur) return null;
  return <div className="flex items-baseline justify-between"><span>Total, hors livraison</span><Total montant={total} /></div>;
}
