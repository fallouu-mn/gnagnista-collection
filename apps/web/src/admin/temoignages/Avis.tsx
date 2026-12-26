import { type AvisAdmin, lienWhatsApp, type NouvelAvis } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { admin } from '../../donnees/admin';
import { ErreurAffichable } from '../../donnees/transport';
import { Bouton, BoutonExterne, Champ, ChampTexte, GroupePuces, Puce, toast } from '../../ui';
import { Attente, Vide } from '../composants/Attente';
import { BoutonSupprimer } from '../composants/BoutonSupprimer';
import { MessageErreur } from '../composants/MessageErreur';
import { Page, useRetour } from '../composants/Page';
import { useVoirErreur } from '../composants/useVoirErreur';
import { montrerErreur, requetes, useAction, useAnnulation } from '../donnees';
import { avecReponse, blocage, messageDemande, REPONSES, reponseDe, sansAccord } from './demande';

const PARENT = '/admin/temoignages';
type Saisie = Required<NouvelAvis>;
const attente = (contenu: ReactNode) => <Page titre="Avis" parent={PARENT}>{contenu}</Page>;

/** `?commande=` : l'avis d'une commande livrée, avec le prénom déjà rempli. */
export function NouvelAvisClient() {
  const [adresse] = useSearchParams();
  const id = adresse.get('commande');
  const commande = useQuery({ ...requetes.commande(id ?? ''), enabled: id !== null });
  if (id !== null && !commande.data) return attente(<Attente requete={commande}>{() => null}</Attente>);
  return <Formulaire depart={{ nom: commande.data?.prenom ?? '', message: '', commandeId: commande.data?.prenom ? commande.data.id : null, accord: false, publie: false }} />;
}

export function ModifierAvis() {
  const { id } = useParams();
  const avis = useQuery(requetes.avis());
  const a = avis.data?.find((x) => x.id === id);
  if (a) return <Formulaire key={a.id} existant={a} depart={a} />;
  if (!avis.data) return attente(<Attente requete={avis}>{() => null}</Attente>);
  return attente(avis.isFetching ? <p role="status" className="py-8 text-doux">Chargement…</p> : <Vide>Cet avis n’existe plus.</Vide>);
}

const saisieDe = ({ nom, message, commandeId, accord, publie }: Saisie): Saisie => ({ nom, message, commandeId, accord, publie });

function Formulaire({ existant, depart }: { existant?: AvisAdmin; depart: Saisie }) {
  const retour = useRetour(PARENT);
  const annulation = useAnnulation();
  const [s, setS] = useState(() => saisieDe(depart));
  const [erreurs, setErreurs] = useState<{ nom?: string; message?: string; accord?: string }>({});
  useVoirErreur(erreurs);
  const changer = (m: Partial<Saisie>) => { setErreurs({}); setS((avant) => ({ ...avant, ...m })); };

  const garde = useAction((a: Saisie) => (existant ? admin.modifierAvis(existant.id, a) : admin.creerAvis(a)), {
    change: ['avis'],
    succes: (apres, a) => {
      retour();
      const texte = a.publie ? (existant?.publie ? 'Avis à jour' : 'Avis publié') : existant?.publie ? 'Avis masqué' : 'Avis enregistré';
      toast({
        texte: `${texte} : ${apres.nom}`, detail: a.publie ? 'Vos clientes le voient déjà' : 'Vos clientes ne le voient pas',
        annuler: annulation(['avis'], () => (existant ? admin.modifierAvis(existant.id, saisieDe(existant)) : admin.supprimerAvis(apres.id))),
      });
    },
    echec: (e) => { if (e instanceof ErreurAffichable) setErreurs(e.champs); montrerErreur(e); },
  });
  const suppression = useAction((a: AvisAdmin) => admin.supprimerAvis(a.id), {
    change: ['avis'],
    succes: (_, a) => { retour(); toast({ texte: `Avis supprimé : ${a.nom}`, annuler: annulation(['avis'], () => admin.creerAvis(saisieDe(a))) }); },
  });
  const enCours = garde.enCours || suppression.enCours;
  const envoyer = (publie: boolean) => {
    const a = { ...s, nom: s.nom.trim(), message: s.message.trim(), publie };
    const erreur = { ...(!a.nom && { nom: 'Écrivez le nom de la cliente.' }), ...((publie || sansAccord(a, !!existant?.publie)) && blocage(a)) };
    if (Object.keys(erreur).length) setErreurs(erreur);
    else garde.lancer(a);
  };

  const affiche = existant?.publie;
  return (
    <Page titre="Avis" parent={PARENT} actions={affiche
      ? <><Bouton variante="contour" enCours={enCours} onClick={() => envoyer(false)}>Masquer</Bouton><Bouton enCours={enCours} onClick={() => envoyer(true)}>Enregistrer</Bouton></>
      : <><Bouton variante="contour" enCours={enCours} onClick={() => envoyer(false)}>Enregistrer</Bouton><Bouton enCours={enCours} onClick={() => envoyer(true)}>Publier</Bouton></>}
    >
      {/* Dans un nouvel onglet : la saisie reste ici, prête pour la réponse. */}
      <BoutonExterne variante="noir" large href={lienWhatsApp('', messageDemande(s.nom))} target="_blank" rel="noopener" className="mt-1">Demander son avis sur WhatsApp</BoutonExterne>
      <p className="mt-2 text-note text-doux">Le message est prêt. Dans WhatsApp, choisissez la cliente, puis envoyez.</p>
      <div className="mt-5 grid gap-5">
        <Champ label="Son nom" forme="carre" autoComplete="off" maxLength={60} value={s.nom} erreur={erreurs.nom} onChange={(e) => changer({ nom: e.target.value })} />
        <div>
          <p className="mb-2 font-semibold">Sa réponse</p>
          <GroupePuces nom="Sa réponse">{REPONSES.map((r, i) => <Puce key={r} active={reponseDe(s.message) === r} onClick={() => changer({ message: avecReponse(s.message, r).slice(0, 600) })}>{i + 1}. {r}</Puce>)}</GroupePuces>
        </div>
        <ChampTexte label="Son message" aide="Avec ses mots à elle." maxLength={600} value={s.message} erreur={erreurs.message} onChange={(e) => changer({ message: e.target.value })} />
      </div>
      <label className="mt-[18px] flex min-h-touche cursor-pointer items-center gap-3 font-semibold">
        <input type="checkbox" checked={s.accord} onChange={(e) => changer({ accord: e.target.checked })} aria-invalid={erreurs.accord ? true : undefined} className="size-[26px] shrink-0 accent-vif" />
        La cliente est d’accord pour l’afficher
      </label>
      <MessageErreur>{erreurs.accord}</MessageErreur>
      {existant && <BoutonSupprimer enCours={enCours} onClick={() => suppression.lancer(existant)}>Supprimer cet avis</BoutonSupprimer>}
    </Page>
  );
}
