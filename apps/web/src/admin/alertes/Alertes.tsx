import type { LectureAlertes } from '@gnagnista/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { admin } from '../../donnees/admin';
import { Attente, Vide } from '../composants/Attente';
import { Ligne, Liste } from '../composants/Ligne';
import { LIEN, Page } from '../composants/Page';
import { requetes, useAction } from '../donnees';
import { quand } from '../outils';
import { destination } from './destination';

export function Alertes() {
  const cache = useQueryClient();
  const alertes = useQuery(requetes.alertes());
  const { lancer } = useAction((l: LectureAlertes) => admin.lireAlertes(l), { change: ['alertes'] });
  const lire = (l: LectureAlertes) => {
    // Le point s'efface tout de suite, sans attendre le serveur.
    cache.setQueryData(requetes.alertes().queryKey, (avant) => avant?.map((a) => ('toutes' in l || l.ids.includes(a.id) ? { ...a, lue: true } : a)));
    lancer(l);
  };
  return (
    <Page titre="Alertes" parent="/admin">
      <Attente requete={alertes}>
        {(liste) => liste.length === 0 ? <Vide>Aucune alerte. Tout est à jour.</Vide> : (
          <>
            <Liste>
              {liste.map((a) => <Ligne key={a.id} vers={destination(a)} onClick={() => { if (!a.lue) lire({ ids: [a.id] }); }} point={!a.lue} titre={a.message} details={[quand(a.creeLe)]} />)}
            </Liste>
            {liste.some((a) => !a.lue) && <button type="button" onClick={() => lire({ toutes: true })} className={`${LIEN} mt-4`}>Tout marquer comme lu</button>}
          </>
        )}
      </Attente>
    </Page>
  );
}
