import { NOM_MOYEN } from '@gnagnista/shared';
import { motion } from 'motion/react';
import { type ReactNode, useEffect, useRef } from 'react';
import { changements, empreinte } from '../commande/changements';
import { EtapeInfos } from '../commande/EtapeInfos';
import { EtapePaiement } from '../commande/EtapePaiement';
import { allerA, type Etape, ouvrirPanneau, useCommande, useVue } from '../commande/store';
import { useCommander } from '../commande/useCommander';
import { Bouton, BoutonLien, DOUX, EcranErreur, Panneau, useReduit } from '../../ui';
import { DessinPanier, PageVide } from '../dessins/Dessins';
import { useLignes } from './lignes';
import { ListeArticles } from './ListeArticles';
import { Total } from './Total';
import { accepter, fermerPanier, usePanier, useTiroir } from './store';

const TITRE: Record<Etape, string> = { panier: 'Votre panier', infos: 'Vos infos', paiement: 'Paiement' };

/** Du panier à la commande, dans le même tiroir : panier, infos, paiement. */
export function Panier() {
  const ouvert = useTiroir((s) => s.ouvert);
  const vide = usePanier((s) => s.lignes.length === 0);
  const demandee = useVue((s) => s.etape);
  const etape = vide ? 'panier' : demandee;
  const fermer = () => { fermerPanier(); useVue.setState({ etape: 'panier', avertissement: null }); };
  return (
    <Panneau ouvert={ouvert} fermer={fermer} titre={TITRE[etape]} pied={!vide && etape === 'panier' && <Pied />}>
      <EnAttente />
      {vide ? (
        <PageVide dessin={<DessinPanier className="h-[128px]" />} className="pt-6" suite={<BoutonLien to="/boutique" onClick={fermer}>Voir la collection</BoutonLien>}>Il est vide pour l’instant.</PageVide>
      ) : <Glisse key={etape} etape={etape}><Contenu etape={etape} /></Glisse>}
    </Panneau>
  );
}

/** Chaque étape arrive de son côté, et le clavier la suit. */
function Glisse({ etape, children }: { etape: Etape; children: ReactNode }) {
  const sens = useVue((s) => s.sens);
  const reduit = useReduit();
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // À l'ouverture, le tiroir a déjà le focus. Ensuite, le bouton touché a disparu : on le reprend ici.
    if (document.activeElement === document.body) (boite.current?.querySelector<HTMLElement>('input') ?? boite.current)?.focus({ preventScroll: true });
  }, []);
  return <motion.div ref={boite} tabIndex={-1} className="outline-none" initial={reduit || (etape === 'panier' && sens === 1) ? false : { x: sens * 70 }} animate={{ x: 0 }} transition={{ duration: 0.42, ease: DOUX }}>{children}</motion.div>;
}

function Contenu({ etape }: { etape: Etape }) {
  const panier = useLignes();
  const commander = useCommander();
  const { avertissement, vu } = useVue();
  if (panier.erreur) return <EcranErreur message={`${panier.erreur.message} Votre panier est conservé.`} reessayer={panier.reessayer} />;
  if (panier.enAttente) return <p role="status" className="py-8 text-doux">Vérification des prix…</p>;
  if (etape !== 'panier') {
    // La vendeuse a changé quelque chose pendant ce temps : on le dit sans toucher à la saisie, et rien ne se commande avant d'avoir revu le panier.
    const bouge = vu !== null && vu !== empreinte(panier);
    return (
      <>
        {bouge && <Change texte={changements(panier) ?? 'Le total n’est plus le même.'}><button type="button" onClick={() => allerA('panier')} className="block min-h-touche font-bold underline">Voir mon panier</button></Change>}
        {etape === 'infos' ? <EtapeInfos bouge={bouge} /> : <EtapePaiement panier={panier} commander={commander} bouge={bouge} />}
      </>
    );
  }
  const texte = avertissement ?? changements(panier);
  return (
    <>
      {texte && <Change texte={`${texte} Vérifiez le nouveau total avant de continuer.`} />}
      <ListeArticles panier={panier} />
    </>
  );
}

const Change = ({ texte, children }: { texte: string; children?: ReactNode }) => (
  <div role="alert" className="mb-2 border-l-4 border-vif bg-voile px-4 py-3"><b className="block">Votre panier a changé</b>{texte}{children}</div>
);

function Pied() {
  const panier = useLignes();
  const { total, enAttente, erreur } = panier;
  if (enAttente || erreur) return null;
  const suivant = () => {
    accepter(panier.lignes);
    useVue.setState({ avertissement: null, vu: empreinte(panier) });
    allerA('infos');
  };
  return (
    <div className="grid gap-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4"><span>Total, hors livraison</span><Total montant={total} /></div>
      <Bouton large disabled={total === 0} onClick={suivant}>Commander sur WhatsApp</Bouton>
    </div>
  );
}

/** Le panneau de paiement a été fermé : on peut toujours y revenir. */
function EnAttente() {
  const c = useCommande((s) => s.commande);
  if (c?.etape !== 'A_PAYER' || !c.moyen) return null;
  return (
    <div className="mb-3 flex items-center justify-between gap-3 bg-voile px-4 py-2">
      <span>Paiement {NOM_MOYEN[c.moyen]} en attente<small className="block text-note text-doux">Commande {c.reference}</small></span>
      <button type="button" onClick={() => { fermerPanier(); ouvrirPanneau(); }} className="min-h-touche font-bold text-vif">Reprendre</button>
    </div>
  );
}
