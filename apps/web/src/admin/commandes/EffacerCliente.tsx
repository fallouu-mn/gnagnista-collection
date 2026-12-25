import type { CommandeAdmin } from '@gnagnista/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { admin } from '../../donnees/admin';
import { Bouton, Panneau, toast } from '../../ui';
import { BoutonSupprimer } from '../composants/BoutonSupprimer';
import { requetes, useAction } from '../donnees';

/** Le seul geste de l'admin qui ne s'annule pas : il demande donc une confirmation. */
export function EffacerCliente({ c, avecAvis }: { c: CommandeAdmin; avecAvis: boolean }) {
  const cache = useQueryClient();
  const [ouvert, setOuvert] = useState(false);
  const fermer = () => setOuvert(false);
  const { lancer, enCours } = useAction(() => admin.effacerCliente(c.id), {
    change: ['commandes', 'avis', 'visiteuses'],
    succes: (apres) => {
      cache.setQueryData(requetes.commande(c.id).queryKey, apres);
      toast({ texte: `${c.reference} : informations effacées`, detail: 'Les articles, le total et la date restent' });
    },
  });
  const donnees = ['le prénom', c.telephone && 'le téléphone', c.quartier && 'le quartier'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' et $1');
  return (
    <>
      <BoutonSupprimer onClick={() => setOuvert(true)}>Effacer ses informations</BoutonSupprimer>
      <Panneau
        ouvert={ouvert} fermer={fermer} titre="Effacer ses informations ?" forme="feuille"
        pied={<div className="grid gap-2.5"><Bouton large enCours={enCours} onClick={() => lancer()}>Effacer pour toujours</Bouton><Bouton large variante="contour" onClick={fermer}>Garder</Bouton></div>}
      >
        <p>Pour <b>{c.prenom}</b>, commande {c.reference}, vous effacez {donnees}, et le lien avec sa visite.</p>
        <p className="mt-3">C’est définitif : vous ne pourrez ni revenir en arrière, ni lui écrire d’ici, ni changer cette commande. Les articles, le total et la date restent.</p>
        {avecAvis && <p className="mt-3">Son avis reste dans Témoignages, avec son nom. Supprimez-le à part si elle le demande.</p>}
      </Panneau>
    </>
  );
}
