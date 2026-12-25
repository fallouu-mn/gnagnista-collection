import { type CommandeSuivie, fcfa, NOM_MOYEN, type OptionPaiement } from '@gnagnista/shared';
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { boutique } from '../../donnees/boutique';
import { ErreurAffichable } from '../../donnees/transport';
import { Bouton, BoutonExterne, cite, classes, LogoPaiement, Panneau, toast } from '../../ui';
import { useRideau } from '../cadre/etatRideau';
import { useReglages } from '../outils';
import { ouvrirPanier, retirerCommandees } from '../panier/store';
import { noter } from '../visites/visites';
import { messageDuLien, morceaux } from './changements';
import { allerA, aRappeler, type CommandeEnCours, fermerPanneau, garderCommande, ouvrirPanneau, useCommande, useVue } from './store';
import { cleCommande } from './useCommander';

/** Payer, faire la capture, l'envoyer, puis dire si le message est parti. Le panneau revient tout seul après un rechargement. */
export function PanneauCommande() {
  const rideau = useRideau((s) => s.etat);
  const commande = useCommande((s) => s.commande);
  const ouvert = useVue((s) => s.panneau);
  useEffect(() => {
    if (rideau !== 'fini') return;
    const { commande: gardee } = useCommande.getState();
    if (!gardee) return;
    if (!aRappeler(gardee, Date.now())) { garderCommande(null); return; }
    const minuterie = setTimeout(ouvrirPanneau, 300);
    return () => clearTimeout(minuterie);
  }, [rideau]);
  const suivi = useQuery({
    queryKey: cleCommande(commande?.reference ?? ''), queryFn: () => boutique.commande(commande!.reference, commande!.jeton), staleTime: 0, enabled: ouvert && !!commande,
  });
  const issue = issueDe(suivi);
  const prete = commande?.etape === 'PRETE';
  const question = prete && !issue;
  const titre = !commande ? 'Commande' : question ? 'Avez-vous envoyé votre message ?' : issue && prete ? FINI[issue] : `Paiement par ${commande.moyen ? NOM_MOYEN[commande.moyen] : 'téléphone'}`;
  return (
    <Panneau ouvert={ouvert && !!commande} fermer={fermerPanneau} titre={titre} titreCache={!question} forme="feuille">
      {commande && (issue ? <Issue commande={commande} issue={issue} /> : prete ? <Prete commande={commande} /> : <APayer key={commande.reference} commande={commande} suivi={suivi} />)}
    </Panneau>
  );
}

const usePrenom = () => useReglages()?.apropos.nom.split(' ')[0] || 'La vendeuse';

type Suivi = UseQueryResult<CommandeSuivie>;
type Fin = 'ANNULEE' | 'CONFIRMEE';
const FINI: Record<Fin, string> = { ANNULEE: 'Commande annulée', CONFIRMEE: 'C’est confirmé' };

/** Ce que la vendeuse, ou les 24 heures, ont décidé depuis. */
function issueDe({ data, error }: Suivi): Fin | null {
  if (error instanceof ErreurAffichable && error.statut === 404) return 'ANNULEE';
  return data?.statut === 'ANNULEE' ? 'ANNULEE' : data?.statut === 'CONFIRMEE' || data?.statut === 'LIVREE' ? 'CONFIRMEE' : null;
}

function Issue({ commande: c, issue }: { commande: CommandeEnCours; issue: Fin }) {
  const prenom = usePrenom();
  const oublier = () => { fermerPanneau(); garderCommande(null); };
  if (issue === 'CONFIRMEE') {
    return <Finie titre={FINI.CONFIRMEE} bouton="Fermer" faire={() => { if (c.etape === 'A_PAYER') retirerCommandees(c.lignes); oublier(); }}>{c.moyen ? `Le paiement de la commande ${c.reference} est bien arrivé. Merci !` : `${prenom} a confirmé votre commande ${c.reference}. Merci !`}</Finie>;
  }
  // Le message était prêt : le panier est déjà vidé.
  if (c.etape === 'PRETE') return <Finie titre={FINI.ANNULEE} bouton="Fermer" faire={oublier}>La commande {c.reference} a été annulée. Une question ? Écrivez-nous sur WhatsApp.</Finie>;
  return <Finie titre={FINI.ANNULEE} bouton="Voir mon panier" faire={() => { oublier(); allerA('panier'); ouvrirPanier(); }}>La commande {c.reference} n’attend plus de paiement. Votre panier est toujours là.</Finie>;
}

/** WhatsApp ne dit pas au site si le message est parti : on le demande. « Renvoyer » rouvre la même commande. */
function Prete({ commande: c }: { commande: CommandeEnCours }) {
  const prenom = usePrenom();
  const envoye = useMutation({
    mutationFn: () => boutique.confirmerEnvoi(c.reference, c.jeton),
    // Sans réseau, on le dit tout de suite au lieu d'attendre en silence.
    networkMode: 'always',
    onSuccess: () => {
      fermerPanneau();
      garderCommande(null);
      toast({ texte: 'C’est noté, merci !', detail: `${prenom} vous répond sur WhatsApp` });
    },
  });
  return (
    <div className="grid gap-3">
      <p className="mb-1">
        {c.moyen
          ? `Votre commande ${c.reference} est réservée. ${prenom} attend votre message, puis votre capture du paiement.`
          : `Votre commande ${c.reference} est prête dans WhatsApp. Rien ne part tant que vous n’appuyez pas sur Envoyer.`}
      </p>
      {envoye.error && <p role="alert" className="font-semibold text-erreur">{envoye.error.message}</p>}
      <Bouton large enCours={envoye.isPending} onClick={() => envoye.mutate()}>Oui, c’est envoyé</Bouton>
      {c.whatsappUrl && (
        <>
          <BoutonExterne href={c.whatsappUrl} variante="contour" large>Renvoyer le message</BoutonExterne>
          <Bulle message={messageDuLien(c.whatsappUrl)} className="mt-3" />
        </>
      )}
    </div>
  );
}

/** Le message tel que WhatsApp l'affichera. */
export function Bulle({ message, className }: { message: string; className?: string }) {
  return <div className={classes('rounded-[18px_4px_18px_18px] bg-bulle px-[22px] py-5 text-[15.5px] leading-normal wrap-anywhere whitespace-pre-line', className)}>{morceaux(message).map((m, i) => (m.gras ? <b key={i}>{m.texte}</b> : m.texte))}</div>;
}

function APayer({ commande: c, suivi: { data, error, refetch } }: { commande: CommandeEnCours; suivi: Suivi }) {
  const cache = useQueryClient();
  const capture = useMutation({
    mutationFn: () => boutique.capture(c.reference, c.jeton),
    onSuccess: ({ whatsappUrl }) => {
      retirerCommandees(c.lignes);
      garderCommande({ ...c, etape: 'PRETE', whatsappUrl, creeLe: Date.now() });
      // Les stocks viennent de changer.
      void cache.invalidateQueries({ queryKey: ['boutique', 'produit'] });
      noter('WHATSAPP_OUVERT', { detail: c.reference });
      location.assign(whatsappUrl);
    },
    onError: () => void refetch(),
  });
  const reprendre = () => { fermerPanneau(); garderCommande(null); allerA('paiement'); ouvrirPanier(); };
  const abandon = useMutation({ mutationFn: () => boutique.abandonner(c.reference, c.jeton), onSuccess: reprendre, onError: () => void refetch() });

  if (!data?.paiement) {
    return error
      ? <Finie titre="Votre paiement" bouton="Réessayer" faire={() => void refetch()}>{error.message} La commande {c.reference} est conservée.</Finie>
      : <p role="status" className="py-12 text-doux">Chargement de la commande {c.reference}…</p>;
  }
  const o = data.paiement;
  const wave = o.moyen === 'WAVE';
  const erreur = capture.error ?? abandon.error;
  return (
    <>
      <div className={classes('-mx-[26px] -mt-[26px] mb-[22px] pt-[26px] pr-[70px] pb-[22px] pl-[26px]', wave ? 'bg-wave' : 'bg-orange-money')}>
        <span className="mb-1 flex items-center gap-3 font-bold"><LogoPaiement moyen={o.moyen} className="size-10" />{NOM_MOYEN[o.moyen]}</span>
        <b className="block font-titre text-[46px] leading-[1.05] font-normal">{fcfa(o.montant)}</b>
        <span className="text-note font-semibold">Commande {c.reference}</span>
      </div>
      <ol className="mb-[22px]">
        <Pas numero={1} titre={`Payez ${fcfa(o.montant)}`}><Payer option={o} /></Pas>
        <Pas numero={2} titre="Faites une capture d’écran">Celle où l’on voit {cite(wave ? 'Paiement réussi' : 'Transaction réussie')}, le montant et l’heure.</Pas>
        <Pas numero={3} titre="Envoyez-la sur WhatsApp" dernier>Le message est prêt. Ajoutez la capture avec le bouton photo.</Pas>
      </ol>
      {erreur && <p role="alert" className="mb-3 font-semibold text-erreur">{erreur.message}</p>}
      <Bouton large enCours={capture.isPending} onClick={() => capture.mutate()}>J’ai payé, envoyer ma capture</Bouton>
      <Bouton variante="texte" large enCours={abandon.isPending} onClick={() => abandon.mutate()} className="mt-2">Changer de moyen de paiement</Bouton>
    </>
  );
}

function Payer({ option: o }: { option: OptionPaiement }) {
  const nom = NOM_MOYEN[o.moyen];
  const verifier = <>Vérifiez le nom <b className="text-noir">{o.beneficiaire}</b> avant de valider.</>;
  if (o.mode === 'lien') return <><p>{verifier}</p><BoutonExterne href={o.url} variante="noir" large className="mt-3">Rouvrir {nom}</BoutonExterne></>;
  return (
    <>
      <ACopier nom="Numéro" valeur={o.numero} copie={o.numero.replace(/\s/g, '')} />
      <ACopier nom="Montant" valeur={fcfa(o.montant)} copie={String(o.montant)} />
      <p className="mt-2">Ouvrez {o.moyen === 'WAVE' ? 'votre app Wave' : 'Max it, ou composez #144#'}, puis envoyez ce montant à ce numéro. {verifier}</p>
    </>
  );
}

function ACopier({ nom, valeur, copie }: { nom: string; valeur: string; copie: string }) {
  const [etat, setEtat] = useState<'Copier' | 'Copié' | 'Copiez à la main'>('Copier');
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(minuterie.current), []);
  const copier = () => {
    clearTimeout(minuterie.current);
    // Absent sur une adresse sans https, et dans certaines apps.
    const essai = navigator.clipboard ? navigator.clipboard.writeText(copie) : Promise.reject(new Error('sans presse-papiers'));
    essai.then(() => { setEtat('Copié'); minuterie.current = setTimeout(() => setEtat('Copier'), 1500); }, () => setEtat('Copiez à la main'));
  };
  return (
    <div className="grid min-h-[52px] grid-cols-[74px_1fr_auto] items-center gap-2 border-b border-noir/11 text-noir">
      <span>{nom}</span><b className="select-all">{valeur}</b>
      <button type="button" onClick={copier} aria-label={`${etat} : ${nom.toLowerCase()}`} aria-live="polite" className="min-h-touche px-2 font-bold text-vif">{etat}</button>
    </div>
  );
}

function Pas({ numero, titre, dernier, children }: { numero: number; titre: string; dernier?: boolean; children: ReactNode }) {
  return (
    <li className={classes('relative pb-[18px] pl-12', !dernier && 'after:absolute after:top-[34px] after:bottom-1 after:left-[15px] after:w-0.5 after:bg-tendre')}>
      <span aria-hidden="true" className="absolute -top-0.5 left-0 grid size-8 place-items-center rounded-full bg-noir font-bold text-blanc">{numero}</span>
      <b className="block text-lg">{titre}</b>
      <div className="text-doux">{children}</div>
    </li>
  );
}

function Finie({ titre, bouton, faire, children }: { titre: string; bouton: string; faire: () => void; children: ReactNode }) {
  return <div role="status" className="grid gap-5"><p aria-hidden="true" className="pr-12 font-titre text-panneau">{titre}</p><p>{children}</p><Bouton onClick={faire}>{bouton}</Bouton></div>;
}
