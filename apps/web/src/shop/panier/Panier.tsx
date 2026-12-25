import { NOM_MOYEN } from '@gnagnista/shared';
import { motion, useReducedMotion } from 'motion/react';
import { type ReactNode, useEffect, useRef } from 'react';
import { EtapeInfos } from '../commande/EtapeInfos';
import { EtapePaiement } from '../commande/EtapePaiement';
import { allerA, type Etape, ouvrirPanneau, useCommande, useVue } from '../commande/store';
import { useCommander } from '../commande/useCommander';
import { Bouton, BoutonLien, DOUX, EcranErreur, Panneau } from '../../ui';
import { DessinPanier, PageVide } from '../dessins/Dessins';
import { useLignes } from './lignes';
import { ListeArticles } from './ListeArticles';
import { Total } from './Total';
import { fermerPanier, usePanier, useTiroir } from './store';

const TITRE: Record<Etape, string> = { panier: 'Votre panier', infos: 'Vos infos', paiement: 'Paiement' };

/** Du panier à la commande, dans le même tiroir : panier, infos, paiement. */
export function Panier() {
  const ouvert = useTiroir((s) => s.ouvert);
  const vide = usePanier((s) => s.lignes.length === 0);
  const demandee = useVue((s) => s.etape);
  const etape = vide ? 'panier' : demandee;
  const fermer = () => { fermerPanier(); useVue.setState({ etape: 'panier', avertissement: null, notes: {} }); };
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
  const reduit = useReducedMotion();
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
  const { avertissement, notes } = useVue();
  if (panier.erreur) return <EcranErreur message={`${panier.erreur.message} Votre panier est conservé.`} reessayer={panier.reessayer} />;
  if (panier.enAttente) return <p role="status" className="py-8 text-doux">Vérification des prix…</p>;
  if (etape === 'infos') return <EtapeInfos />;
  if (etape === 'paiement') return <EtapePaiement panier={panier} commander={commander} />;
  return (
    <>
      {avertissement && <div role="alert" className="mb-2 border-l-4 border-vif bg-voile px-4 py-3"><b className="block">Votre panier a changé</b>{avertissement} Vérifiez le nouveau total avant de continuer.</div>}
      <ListeArticles panier={panier} notes={notes} />
    </>
  );
}

function Pied() {
  const { total, enAttente, erreur } = useLignes();
  if (enAttente || erreur) return null;
  const suivant = () => { useVue.setState({ avertissement: null, notes: {} }); allerA('infos'); };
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
