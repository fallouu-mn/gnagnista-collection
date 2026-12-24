import { fcfa, type Moyen, MOYENS, NOM_MOYEN } from '@gnagnista/shared';
import type { ReactNode } from 'react';
import { Bouton, classes } from '../../ui';
import { pluriel } from '../composants/textes';
import { useReglages } from '../outils';
import type { PanierLu } from '../panier/lignes';
import { allerA, useInfos } from './store';
import type { useCommander } from './useCommander';

const BANDE: Record<Moyen, string> = { WAVE: 'before:bg-wave', ORANGE_MONEY: 'before:bg-orange-money' };

export function EtapePaiement({ panier, commander }: { panier: PanierLu; commander: ReturnType<typeof useCommander> }) {
  const infos = useInfos();
  const reglages = useReglages();
  const nombre = panier.lignes.reduce((n, l) => n + l.quantite, 0);
  const choisir = (moyen: Moyen | null) => { if (!commander.isPending) commander.mutate({ moyen, panier, infos }); };
  const enCours = commander.isPending ? commander.variables.moyen : undefined;
  return (
    <>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span>{pluriel(nombre, 'article')}</span>
        <b className="font-titre text-[34px] leading-none font-normal whitespace-nowrap tabular-nums">{fcfa(panier.total)}</b>
      </div>
      <p className="text-note text-doux">{infos.mode === 'RETRAIT' ? `Retrait sur place${reglages?.retrait ? `, à ${reglages.retrait.ville}` : ''}.` : 'La livraison se règle à part. Le livreur en fixe le prix selon l’endroit.'}</p>
      {commander.isError && <p role="alert" className="mt-4 font-semibold text-erreur">{commander.error.message}</p>}
      <div aria-busy={commander.isPending} className="mt-[22px] mb-2.5 grid gap-3">
        {MOYENS.map((m) => <Choix key={m} bande={BANDE[m]} attente={enCours === m} onClick={() => choisir(m)} titre={`Payer avec ${NOM_MOYEN[m]}`}>{fcfa(panier.total)}, tout de suite</Choix>)}
        <p className="text-center text-doux">ou</p>
        <Choix bande="before:bg-vif" attente={enCours === null} onClick={() => choisir(null)} titre="Commander sur WhatsApp">Vous réglez avec {reglages?.apropos.nom.split(' ')[0] || 'la vendeuse'} dans la discussion</Choix>
      </div>
      <Bouton variante="texte" large onClick={() => allerA('panier')}>Revenir au panier</Bouton>
    </>
  );
}

function Choix({ bande, titre, attente, onClick, children }: { bande: string; titre: string; attente: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-busy={attente || undefined} className={classes('relative min-h-[84px] overflow-hidden rounded-2xl border-[1.5px] border-noir bg-blanc py-4 pr-5 pl-[30px] text-left transition-transform duration-200 ease-doux before:absolute before:inset-y-0 before:left-0 before:w-3 active:scale-[.98]', bande)}>
      <b className="block text-[19px]">{titre}</b>
      <span className="text-doux">{attente ? 'Un instant…' : children}</span>
    </button>
  );
}
