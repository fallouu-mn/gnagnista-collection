import { fcfa, type Moyen, MOYENS, NOM_MOYEN } from '@gnagnista/shared';
import type { ReactNode } from 'react';
import { Bouton, classes, LogoPaiement } from '../../ui';
import { pluriel } from '../composants/textes';
import { useReglages } from '../outils';
import type { PanierLu } from '../panier/lignes';
import { allerA, useInfos } from './store';
import type { useCommander } from './useCommander';

const BANDE: Record<Moyen, string> = { WAVE: 'before:bg-wave', ORANGE_MONEY: 'before:bg-orange-money' };

export function EtapePaiement({ panier, commander, bouge }: { panier: PanierLu; commander: ReturnType<typeof useCommander>; /** Le panier a changé depuis qu'elle l'a vu. */ bouge: boolean }) {
  const infos = useInfos();
  const reglages = useReglages();
  const nombre = panier.lignes.reduce((n, l) => n + l.quantite, 0);
  const choisir = (moyen: Moyen | null) => {
    if (bouge) allerA('panier');
    else if (!commander.isPending) commander.mutate({ moyen, panier, infos });
  };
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
        {MOYENS.map((m) => <Choix key={m} bande={BANDE[m]} logo={<LogoPaiement moyen={m} className="size-12" />} attente={enCours === m} onClick={() => choisir(m)} titre={`Payer avec ${NOM_MOYEN[m]}`}>{fcfa(panier.total)}, tout de suite</Choix>)}
        <p className="text-center text-doux">ou</p>
        <Choix bande="before:bg-vif" logo={<LogoWhatsApp />} attente={enCours === null} onClick={() => choisir(null)} titre="Commander sur WhatsApp">Vous réglez avec {reglages?.apropos.nom.split(' ')[0] || 'la vendeuse'} dans la discussion</Choix>
      </div>
      <Bouton variante="texte" large onClick={() => allerA('panier')}>Revenir au panier</Bouton>
    </>
  );
}

const LogoWhatsApp = () => (
  <span aria-hidden="true" className="grid size-12 flex-none place-items-center rounded-full bg-vif">
    <span style={{ maskImage: 'url(/icones/whatsapp.svg)' }} className="size-[26px] bg-blanc mask-contain mask-center mask-no-repeat" />
  </span>
);

function Choix({ bande, logo, titre, attente, onClick, children }: { bande: string; logo: ReactNode; titre: string; attente: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-busy={attente || undefined} className={classes('relative flex min-h-[84px] items-center gap-3.5 overflow-hidden rounded-2xl border-[1.5px] border-noir bg-blanc py-4 pr-2.5 pl-[26px] text-left transition-transform duration-200 ease-doux tablette:gap-4 tablette:pr-5 tablette:pl-[30px] before:absolute before:inset-y-0 before:left-0 before:w-3 active:scale-[.98]', bande)}>
      {logo}
      <span className="min-w-0">
        <b className="block text-lg whitespace-nowrap tablette:text-[19px]">{titre}</b>
        <span className="block text-doux">{attente ? 'Un instant…' : children}</span>
      </span>
    </button>
  );
}
