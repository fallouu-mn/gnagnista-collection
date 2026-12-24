import { fcfa, type ProduitAdmin } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { Attente, Vide } from '../composants/Attente';
import { Ligne, Liste } from '../composants/Ligne';
import { LIEN, Page } from '../composants/Page';
import { requetes } from '../donnees';
import { JOUR, pluriel } from '../outils';
import { corbeille, couverture, prixDe } from './calculs';
import { useGestes } from './useGestes';

/** Le serveur efface un article 30 jours après sa suppression. */
function reste(p: ProduitAdmin, maintenant: number): string {
  const jours = 30 - Math.floor((maintenant - Date.parse(p.archiveLe ?? '')) / JOUR);
  return jours > 0 ? `Encore ${pluriel(jours, 'jour')}` : 'Bientôt effacé';
}

export function Corbeille() {
  const produits = useQuery({ ...requetes.produits(), select: corbeille });
  const { remettre, enCours } = useGestes();
  const maintenant = produits.dataUpdatedAt;
  return (
    <Page titre="Corbeille" parent="/admin/produits">
      <p className="mb-2">Un produit supprimé reste ici 30 jours, puis il disparaît pour de bon. Vos clientes ne le voient plus.</p>
      <Attente requete={produits}>
        {(liste) => liste.length === 0 ? <Vide>La corbeille est vide.</Vide> : (
          <Liste>
            {liste.map((p) => (
              <Ligne key={p.id} image={couverture(p)} titre={p.nom} details={[fcfa(prixDe(p)), reste(p, maintenant)]} fin={<button type="button" disabled={enCours} aria-label={`Remettre ${p.nom}`} onClick={() => remettre(p)} className={LIEN}>Remettre</button>} />
            ))}
          </Liste>
        )}
      </Attente>
    </Page>
  );
}
