import { avecIndicatif } from '@gnagnista/shared';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Bouton, Champ, classes } from '../../ui';
import { useReglages } from '../outils';
import { allerA, type Infos, useInfos } from './store';
import type { ErreursInfos } from './verifier';

type Verifier = (infos: Infos) => ErreursInfos;
/** Connexion coupée : on laisse passer, le serveur vérifie la commande avec le même schéma. */
const charger = (): Promise<Verifier> => import('./verifier').then((m) => m.erreursInfos, () => () => ({}));

/** `bouge` : le panier a changé pendant la saisie. Les infos sont gardées, et on repasse par le panier. */
export function EtapeInfos({ bouge }: { bouge: boolean }) {
  const garde = useInfos();
  const reglages = useReglages();
  // La vendeuse peut arrêter le retrait : l'ancien choix de l'appareil ne compte plus.
  const infos: Infos = reglages?.retrait ? garde : { ...garde, mode: 'LIVRAISON' };
  // Connu dès le premier essai : les messages s'effacent ensuite pendant la frappe.
  const [verifier, setVerifier] = useState<Verifier | null>(null);
  const formulaire = useRef<HTMLFormElement>(null);
  const erreurs = verifier?.(infos) ?? {};
  const retrait = infos.mode === 'RETRAIT';

  useEffect(() => { void charger(); }, []);

  const continuer = async (e: FormEvent) => {
    e.preventDefault();
    const verification = await charger();
    setVerifier(() => verification);
    const manque = verification(infos);
    const premier = (['prenom', 'telephone', 'quartier'] as const).find((c) => manque[c]);
    if (premier) formulaire.current!.querySelector<HTMLInputElement>(`[name=${premier}]`)?.focus();
    else {
      useInfos.setState({ mode: infos.mode });
      allerA(bouge ? 'panier' : 'paiement');
    }
  };

  return (
    <form ref={formulaire} noValidate onSubmit={(e) => { void continuer(e); }} className="grid gap-3.5">
      {reglages?.retrait && (
        <div role="group" aria-label="Livraison ou retrait" className="grid grid-cols-2 gap-2.5">
          <Mode actif={!retrait} choisir={() => useInfos.setState({ mode: 'LIVRAISON' })} titre="Livraison" detail={reglages.apropos.zones || 'À convenir'} />
          <Mode actif={retrait} choisir={() => useInfos.setState({ mode: 'RETRAIT' })} titre="Venir sur place" detail={reglages.retrait.ville} />
        </div>
      )}
      <Champ label="Prénom" name="prenom" autoComplete="given-name" autoCapitalize="words" enterKeyHint="next" maxLength={60} value={infos.prenom} onChange={(e) => useInfos.setState({ prenom: e.target.value })} erreur={erreurs.prenom} />
      <Champ label="Téléphone" name="telephone" type="tel" inputMode="tel" autoComplete="tel" enterKeyHint={retrait ? 'done' : 'next'} maxLength={30} prefixe={avecIndicatif(infos.telephone) ? undefined : '+221'} aide="Hors du Sénégal, commencez par + et l’indicatif du pays." value={infos.telephone} onChange={(e) => useInfos.setState({ telephone: e.target.value })} erreur={erreurs.telephone} />
      {!retrait && <Champ label="Quartier, ou ville et pays" name="quartier" autoComplete="address-level3" autoCapitalize="words" enterKeyHint="done" maxLength={80} value={infos.quartier} onChange={(e) => useInfos.setState({ quartier: e.target.value })} erreur={erreurs.quartier} />}
      <p className="text-note text-doux">{retrait ? 'L’adresse exacte et l’heure se fixent dans la discussion.' : 'Le livreur fixe le prix selon l’endroit. On vous le confirme avant l’envoi.'}</p>
      <Bouton type="submit" large>Continuer</Bouton>
      <Bouton variante="texte" onClick={() => allerA('panier')}>Revenir au panier</Bouton>
    </form>
  );
}

function Mode({ actif, choisir, titre, detail }: { actif: boolean; choisir: () => void; titre: string; detail: string }) {
  return (
    <button type="button" aria-pressed={actif} onClick={choisir} className={classes('min-h-16 rounded-champ border-[1.5px] border-noir p-2 leading-tight font-semibold transition-colors duration-200', actif ? 'bg-noir text-blanc' : 'bg-blanc')}>
      {titre}<small className="block text-note leading-tight font-normal">{detail}</small>
    </button>
  );
}
