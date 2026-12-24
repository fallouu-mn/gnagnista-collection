import type { AvisAdmin } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { BoutonLien } from '../../ui';
import { Attente, Vide } from '../composants/Attente';
import { Etiquette, Ligne, Liste } from '../composants/Ligne';
import { Page } from '../composants/Page';
import { requetes } from '../donnees';

const etiquette = (a: AvisAdmin) => (a.publie ? <Etiquette ton="noir">Affiché</Etiquette> : a.message ? <Etiquette ton="gris">Masqué</Etiquette> : <Etiquette>À remplir</Etiquette>);

export function Temoignages() {
  const avis = useQuery(requetes.avis());
  return (
    <Page titre="Témoignages" parent="/admin/plus" actions={<BoutonLien to="/admin/temoignages/nouveau">Ajouter un avis</BoutonLien>}>
      <p>Recopiez ici ce que vos clientes vous ont vraiment écrit.</p>
      <Attente requete={avis}>
        {(liste) => liste.length === 0 ? <Vide>Aucun avis pour le moment. Après une livraison, demandez à la cliente ce qu’elle en pense : le message est déjà prêt.</Vide> : (
          <Liste>{liste.map((a) => <Ligne key={a.id} vers={`/admin/temoignages/${a.id}`} titre={a.nom} details={[<span className="line-clamp-2">{a.message || 'Avis à recevoir'}</span>]} fin={etiquette(a)} />)}</Liste>
        )}
      </Attente>
    </Page>
  );
}
