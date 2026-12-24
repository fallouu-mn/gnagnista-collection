import { type FormEvent, useRef, useState } from 'react';
import { Bouton, Champ, classes } from '../../ui';
import { useReglages } from '../outils';
import { allerA, erreursInfos, type Infos, useInfos } from './store';

export function EtapeInfos() {
  const garde = useInfos();
  const reglages = useReglages();
  // La vendeuse peut arrêter le retrait : l'ancien choix de l'appareil ne compte plus.
  const infos: Infos = reglages?.retrait ? garde : { ...garde, mode: 'LIVRAISON' };
  const [essaye, setEssaye] = useState(false);
  const formulaire = useRef<HTMLFormElement>(null);
  const erreurs = essaye ? erreursInfos(infos) : {};
  const retrait = infos.mode === 'RETRAIT';

  const continuer = (e: FormEvent) => {
    e.preventDefault();
    setEssaye(true);
    const manque = erreursInfos(infos);
    const premier = manque.prenom ? 'prenom' : manque.quartier ? 'quartier' : null;
    if (premier) formulaire.current!.querySelector<HTMLInputElement>(`[name=${premier}]`)?.focus();
    else {
      useInfos.setState({ mode: infos.mode });
      allerA('paiement');
    }
  };

  return (
    <form ref={formulaire} noValidate onSubmit={continuer} className="grid gap-3.5">
      {reglages?.retrait && (
        <div role="group" aria-label="Livraison ou retrait" className="grid grid-cols-2 gap-2.5">
          <Mode actif={!retrait} choisir={() => useInfos.setState({ mode: 'LIVRAISON' })} titre="Livraison" detail={reglages.apropos.zones || 'À convenir'} />
          <Mode actif={retrait} choisir={() => useInfos.setState({ mode: 'RETRAIT' })} titre="Venir sur place" detail={reglages.retrait.ville} />
        </div>
      )}
      <Champ label="Prénom" name="prenom" autoComplete="given-name" autoCapitalize="words" enterKeyHint={retrait ? 'done' : 'next'} maxLength={60} value={infos.prenom} onChange={(e) => useInfos.setState({ prenom: e.target.value })} erreur={erreurs.prenom} />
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
      {titre}<small className="block text-note font-normal">{detail}</small>
    </button>
  );
}
