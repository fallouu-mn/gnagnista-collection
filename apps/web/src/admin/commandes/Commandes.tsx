import { STATUTS } from '@gnagnista/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { cite, GroupePuces, Puce } from '../../ui';
import { Attente, Vide } from '../composants/Attente';
import { Liste } from '../composants/Ligne';
import { Page } from '../composants/Page';
import { Recherche } from '../composants/Recherche';
import { useFiltres } from '../composants/useFiltres';
import { requetes } from '../donnees';
import { LigneCommande } from './LigneCommande';
import { FILTRES, trierCommandes } from './statuts';

export function Commandes() {
  const [filtres, regler] = useFiltres();
  const statut = STATUTS.find((s) => s === filtres.get('statut'));
  const mots = filtres.get('q') ?? '';
  const q = usePause(mots.trim());
  const commandes = useQuery({ ...requetes.commandes({ statut, q: q || undefined }), select: trierCommandes, placeholderData: keepPreviousData });

  return (
    <Page titre="Commandes">
      <Recherche nom="Chercher une référence ou un prénom" valeur={mots} changer={(m) => regler('q', m)} />
      <GroupePuces nom="Statut" className="mt-3 mb-3">
        {FILTRES.map((f) => <Puce key={f.nom} active={f.statut === statut} onClick={() => regler('statut', f.statut)}>{f.nom}</Puce>)}
      </GroupePuces>
      {statut === 'PAIEMENT_ATTENDU' && <p className="mb-1 text-note text-doux">Ces clientes ont choisi de payer, sans dire encore qu’elles l’ont fait. Sans nouvelle, la commande s’annule seule après 24 heures.</p>}
      <Attente requete={commandes}>
        {(liste) => liste.length > 0
          ? <Liste>{liste.map((c) => <LigneCommande key={c.id} c={c} />)}</Liste>
          : <Vide>{q ? `Aucune commande trouvée pour ${cite(q)}.${statut ? '' : ` Regardez aussi dans ${cite('Paiement attendu')}.`}` : statut ? 'Aucune commande ici.' : 'Aucune commande pour le moment. Vous serez prévenue dès la première.'}</Vide>}
      </Attente>
    </Page>
  );
}

/** Attend une petite pause dans la saisie, pour ne pas interroger le serveur à chaque lettre. */
function usePause(valeur: string): string {
  const [posee, setPosee] = useState(valeur);
  useEffect(() => {
    const t = setTimeout(() => setPosee(valeur), 250);
    return () => clearTimeout(t);
  }, [valeur]);
  return valeur ? posee : '';
}
