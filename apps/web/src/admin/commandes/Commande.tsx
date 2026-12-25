import { type CommandeAdmin, detailTaille, envoiIncertain, fcfa, lienWhatsApp, messageVendeuse, NOM_MOYEN, numeroAffiche, type Statut, STATUTS_TERMINES } from '@gnagnista/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useParams } from 'react-router';
import { admin } from '../../donnees/admin';
import { Bouton, BoutonExterne, BoutonLien, cite, LogoPaiement, toast } from '../../ui';
import { Attente } from '../composants/Attente';
import { Etiquette, Ligne } from '../composants/Ligne';
import { LIEN, Page } from '../composants/Page';
import { type Domaine, requetes, useAction, useAnnulation } from '../donnees';
import { majuscule, quand } from '../outils';
import { EtiquetteStatut } from './LigneCommande';
import { EffacerCliente } from './EffacerCliente';
import { lieu, nomCliente, retour } from './statuts';

const CHANGE: Domaine[] = ['commandes', 'ventes', 'produits', 'alertes'];

export function Commande() {
  const { id = '' } = useParams();
  const commande = useQuery(requetes.commande(id));
  return commande.data ? <Detail c={commande.data} /> : <Page titre="Commande" parent="/admin/commandes"><Attente requete={commande}>{() => null}</Attente></Page>;
}

const appli = (c: CommandeAdmin) => (c.paiement ? NOM_MOYEN[c.paiement] : 'votre application');

function Detail({ c }: { c: CommandeAdmin }) {
  const cache = useQueryClient();
  const annulation = useAnnulation();
  const { data: vendeuse = '' } = useQuery({ ...requetes.reglages(), select: (r) => r.apropos.nom.split(' ')[0] });
  const { data: avis } = useQuery({ ...requetes.avis(), enabled: STATUTS_TERMINES.includes(c.statut), select: (l) => l.find((a) => a.commandeId === c.id) });
  const { lancer, enCours } = useAction(({ vers }: { vers: Statut; dit: string }) => admin.changerStatut(c.id, vers), {
    change: CHANGE,
    succes: (apres, { vers, dit }) => {
      // Tout de suite : les anciens boutons ne doivent pas rester sous le doigt.
      cache.setQueryData(requetes.commande(c.id).queryKey, apres);
      const chemin = retour(c.statut, vers);
      toast({
        texte: dit, image: c.lignes[0]?.photo ?? undefined,
        annuler: chemin && annulation(CHANGE, async () => { for (const s of chemin) await admin.changerStatut(c.id, s); }),
      });
    },
  });
  const bouton = (texte: string, vers: Statut, dit: string, variante?: 'contour' | 'noir') => <Bouton variante={variante} enCours={enCours} onClick={() => lancer({ vers, dit: `${c.reference} : ${dit}` })}>{texte}</Bouton>;

  const { note, actions } = c.prenom === null ? { note: 'Vous avez effacé les informations de cette cliente. Les articles, le total et la date restent. Cette commande ne change plus.', actions: undefined } : ({
    A_VERIFIER: {
      note: <>Une capture d’écran peut être fausse : ne confirmez que si l’argent est arrivé. Les articles sont réservés en attendant.</>,
      actions: <>{bouton('Pas reçu', 'ANNULEE', 'annulée, les articles reviennent en stock', 'contour')}{bouton('Argent reçu', 'CONFIRMEE', 'argent reçu, commande confirmée')}</>,
    },
    NOUVELLE: {
      note: 'Confirmez quand vous êtes d’accord avec la cliente : le stock baisse à ce moment-là.',
      actions: <>{bouton('Annuler', 'ANNULEE', 'annulée', 'contour')}{bouton('Confirmer', 'CONFIRMEE', 'confirmée, le stock a baissé')}</>,
    },
    PAIEMENT_ATTENDU: {
      note: <>La cliente a choisi {appli(c)}, sans dire encore qu’elle a payé. Rien n’est réservé. Si elle vous dit l’avoir fait, passez à la vérification : les articles seront réservés.</>,
      actions: <>{bouton('Annuler', 'ANNULEE', 'annulée', 'contour')}{bouton('Elle a payé', 'A_VERIFIER', 'paiement à vérifier')}</>,
    },
    CONFIRMEE: {
      note: `Le stock a été retiré. Touchez ${cite('Livrée')} quand la cliente a ${c.mode === 'RETRAIT' ? 'pris' : 'reçu'} ses articles.`,
      actions: <>{bouton('Annuler', 'ANNULEE', 'annulée, les articles reviennent en stock', 'contour')}{bouton('Livrée', 'LIVREE', 'livrée')}</>,
    },
    LIVREE: {
      note: avis ? 'Vous avez déjà noté son avis.' : 'Pensez à demander un avis à la cliente.',
      actions: avis ? <BoutonLien to={`/admin/temoignages/${avis.id}`}>Voir son avis</BoutonLien> : <BoutonLien to={`/admin/temoignages/nouveau?commande=${c.id}`}>Ajouter son avis</BoutonLien>,
    },
    ANNULEE: { note: 'Cette commande ne compte pas dans vos ventes.', actions: bouton('Rouvrir', 'NOUVELLE', 'rouverte', 'noir') },
  } satisfies Record<Statut, { note: ReactNode; actions: ReactNode }>)[c.statut];

  const incertain = envoiIncertain(c);
  return (
    <Page titre={c.reference} parent="/admin/commandes" actions={actions}>
      <p className="mt-1.5 mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-2"><EtiquetteStatut c={c} />{incertain && <Etiquette ton="noir">Envoi non confirmé</Etiquette>}<span>{quand(c.creeLe)}</span></p>
      <p className="text-[20px]"><b>{nomCliente(c)}</b>, {lieu(c)}</p>
      {c.telephone && <p><a href={`tel:${c.telephone}`} aria-label={`Appeler ${nomCliente(c)} au ${numeroAffiche(c.telephone)}`} className={LIEN}>{numeroAffiche(c.telephone)}</a></p>}
      {c.telephone && (
        <>
          {incertain && <p className="mt-1 text-note text-doux">La cliente n’a pas encore dit si son message WhatsApp est parti. Si vous ne l’avez pas reçu, écrivez-lui.</p>}
          <BoutonExterne variante="noir" large href={lienWhatsApp(c.telephone, messageVendeuse(c, vendeuse))} target="_blank" rel="noopener" className="my-2.5">Écrire à la cliente</BoutonExterne>
        </>
      )}
      {c.paiement && <p className="mt-2 flex items-center gap-2"><LogoPaiement moyen={c.paiement} className="size-7" /><span>Paiement choisi : <b>{NOM_MOYEN[c.paiement]}</b></span></p>}
      {c.statut === 'A_VERIFIER' && (
        <section aria-label="Paiement à vérifier" className="mt-4 rounded-champ bg-tendre px-5 py-4">
          <p>Ouvrez <b>{appli(c)}</b> et cherchez ce montant exact dans vos paiements reçus :</p>
          <p className="mt-1.5 text-[clamp(38px,11vw,52px)] leading-none font-extrabold tabular-nums">{fcfa(c.total)}</p>
        </section>
      )}
      <div className="mt-1">
        {c.lignes.map((l) => (
          <Ligne key={l.id} image={l.photo} titre={l.nom} details={[[majuscule(detailTaille(l.taille)), l.couleur, `quantité ${l.quantite}`].filter(Boolean).join(', '), l.promo && 'En promo']} fin={<span className="shrink-0">{fcfa(l.prixUnitaire * l.quantite)}</span>} />
        ))}
      </div>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 py-[18px]"><span>Total, hors livraison</span><b className="font-titre text-[33px] leading-tight font-normal tablette:text-[38px]">{fcfa(c.total)}</b></p>
      <p className="text-note text-doux">{note}</p>
      {c.prenom !== null && STATUTS_TERMINES.includes(c.statut) && <EffacerCliente c={c} avecAvis={!!avis} />}
    </Page>
  );
}
