import { STATUTS } from '@gnagnista/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { GroupePuces, Puce } from '../../ui';
import { Attente, Vide } from '../composants/Attente';
import { Liste } from '../composants/Ligne';
import { Page } from '../composants/Page';
import { Recherche } from '../composants/Recherche';
import { requetes } from '../donnees';
import { LigneCommande } from './LigneCommande';
import { FILTRES, trierCommandes } from './statuts';

export function Commandes() {
  // Dans l'adresse : au retour d'une commande, la liste est comme on l'a laissée.
  const [adresse, changerAdresse] = useSearchParams();
  const statut = STATUTS.find((s) => s === adresse.get('statut'));
  const mots = adresse.get('q') ?? '';
  const q = usePause(mots.trim());
  const commandes = useQuery({ ...requetes.commandes({ statut, q: q || undefined }), select: trierCommandes, placeholderData: keepPreviousData });
  const regler = (s: string | undefined, m: string) => changerAdresse({ ...(s && { statut: s }), ...(m && { q: m }) }, { replace: true });

  return (
    <Page titre="Commandes">
      <Recherche nom="Chercher une référence ou un prénom" valeur={mots} changer={(m) => regler(statut, m)} />
      <GroupePuces nom="Statut" className="mt-3 mb-3">
        {FILTRES.map((f) => <Puce key={f.nom} active={f.statut === statut} onClick={() => regler(f.statut, mots)}>{f.nom}</Puce>)}
      </GroupePuces>
      {statut === 'PAIEMENT_ATTENDU' && <p className="mb-1 text-note text-doux">Ces clientes ont choisi de payer, sans dire encore qu’elles l’ont fait. Sans nouvelle, la commande s’annule seule après 24 heures.</p>}
      <Attente requete={commandes}>
        {(liste) => liste.length > 0
          ? <Liste>{liste.map((c) => <LigneCommande key={c.id} c={c} />)}</Liste>
          : <Vide>{q ? `Aucune commande trouvée pour « ${q} ».${statut ? '' : ' Regardez aussi dans « Paiement attendu ».'}` : statut ? 'Aucune commande ici.' : 'Aucune commande pour le moment. Vous serez prévenue dès la première.'}</Vide>}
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
