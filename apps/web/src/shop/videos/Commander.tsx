import type { ProduitCarte } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { requetes } from '../../donnees/requetes';
import { ErreurAffichable } from '../../donnees/transport';
import { Bouton, Panneau } from '../../ui';
import { FinPromo, Prix, reduction } from '../composants/Prix';
import { Achat } from '../produit/Achat';

/** La taille, puis le panier, sans quitter la vidéo. */
export function Commander({ produit, fermer }: { produit: ProduitCarte | null; fermer: () => void }) {
  return <Panneau ouvert={produit !== null} fermer={fermer} titre={produit?.nom ?? ''} forme="feuille">{produit && <Choix key={produit.id} carte={produit} fermer={fermer} />}</Panneau>;
}

function Choix({ carte, fermer }: { carte: ProduitCarte; fermer: () => void }) {
  // Relu à l'ouverture : le prix et le stock sont ceux de maintenant, pas ceux du début de la vidéo.
  const { data: p, error, isFetching, refetch } = useQuery({ ...requetes.produit(carte.slug), refetchOnMount: 'always' });
  if (error instanceof ErreurAffichable && error.statut === 404) return <p role="alert">Cet article n’est plus en vente.</p>;
  if (error && !p) return <div role="alert" className="grid justify-items-start gap-4"><p>{error.message}</p><Bouton variante="noir" enCours={isFetching} onClick={() => void refetch()}>Réessayer</Bouton></div>;
  if (!p) return <p role="status" className="min-h-40 text-doux">Chargement…</p>;
  return (
    <div className="grid gap-3.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Prix produit={p} />
        {p.pourcentage > 0 && <span className="rounded-full bg-vif px-[11px] py-[3px] text-note font-bold text-blanc">{reduction(p.pourcentage)}</span>}
        <FinPromo produit={p} />
      </div>
      <Achat produit={p} feuille={fermer} />
    </div>
  );
}
