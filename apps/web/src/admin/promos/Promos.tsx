import { fcfa } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { BoutonLien } from '../../ui';
import { Attente, Vide } from '../composants/Attente';
import { Etiquette, Ligne, Liste } from '../composants/Ligne';
import { Page } from '../composants/Page';
import { requetes } from '../donnees';
import { dateLongue } from '../outils';
import { couverture, enPromo, prixDe, reductionDe } from '../produits/calculs';

export function Promos() {
  const produits = useQuery({ ...requetes.produits(), select: (l) => l.filter(enPromo) });
  return (
    <Page titre="Promos" parent="/admin/plus" actions={<BoutonLien to="/admin/promos/regler">Faire une promo</BoutonLien>}>
      <p className="mb-2">Les articles en promo passent en premier dans la boutique. Touchez-en un pour prolonger ou arrêter sa promo.</p>
      <Attente requete={produits}>
        {(liste) => liste.length === 0 ? <Vide>Aucune promo en ce moment.</Vide> : (
          <Liste>
            {liste.map((p) => (
              <Ligne key={p.id} vers={`/admin/promos/regler?produits=${p.id}`} image={couverture(p)} titre={p.nom} details={[<>{fcfa(prixDe(p))} au lieu de {fcfa(p.prix)}</>, p.promoFin ? `Jusqu’au ${dateLongue(p.promoFin)}` : 'Sans date de fin']} fin={<Etiquette>−{reductionDe(p)} %</Etiquette>} />
            ))}
          </Liste>
        )}
      </Attente>
    </Page>
  );
}
