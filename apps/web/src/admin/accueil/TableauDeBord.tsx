import { type ProduitAdmin, type ReglagesAdmin } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { BoutonLien, Montant } from '../../ui';
import { manquants } from '../apropos/champs';
import { LigneCommande } from '../commandes/LigneCommande';
import { aTraiter, trierCommandes } from '../commandes/statuts';
import { Attente } from '../composants/Attente';
import { Etiquette, Ligne, Liste } from '../composants/Ligne';
import { Page, Sous } from '../composants/Page';
import { requetes } from '../donnees';
import { dateLongue, pluriel } from '../outils';
import { couverture, enPromo, nomTaille, reductionDe, stockBas, taillesBasses } from '../produits/calculs';
import { Barres } from '../visites/Barres';

export function TableauDeBord() {
  const commandes = useQuery(requetes.commandes());
  const produits = useQuery(requetes.produits());
  const { data: reglages } = useQuery(requetes.reglages());
  const prenom = reglages?.apropos.nom.split(' ')[0];
  return (
    <Page titre={prenom ? `Bonjour ${prenom}` : 'Bonjour'}>
      <p className="mt-1.5 mb-4">Voici votre boutique aujourd’hui.</p>
      <Visites />
      <VentesDuJour />
      <BoutonLien to="/admin/produits/nouveau" large className="mt-3.5">Ajouter un produit</BoutonLien>

      <Sous>À traiter</Sous>
      <Attente requete={commandes}>
        {(liste) => {
          const urgentes = trierCommandes(liste).filter(aTraiter);
          return urgentes.length ? <Liste>{urgentes.map((c) => <LigneCommande key={c.id} c={c} />)}</Liste> : <p>Aucune nouvelle commande pour le moment.</p>;
        }}
      </Attente>

      <Sous>Stock bas</Sous>
      <Attente requete={produits}>{(liste) => <StockBas produits={liste} seuil={reglages?.seuilStock ?? 2} />}</Attente>

      {produits.data && <Promos produits={produits.data.filter(enPromo)} />}
      {reglages && <ACompleter reglages={reglages} />}
    </Page>
  );
}

function Visites() {
  const { data } = useQuery(requetes.statistiques(7));
  const n = data?.parJour.at(-1)?.visiteuses;
  return (
    <Link to="/admin/visites" className="grid w-full grid-cols-[1fr_auto] items-end gap-3.5 bg-vif px-[22px] py-6 text-blanc no-underline">
      <span>
        <b className="block font-titre text-[64px] leading-[.9] font-normal">{n ?? '…'}</b>
        {(n ?? 0) > 1 ? 'visiteuses' : 'visiteuse'} aujourd’hui
      </span>
      {data && <Barres jours={data.parJour} />}
    </Link>
  );
}

function VentesDuJour() {
  const { data: v, isError } = useQuery(requetes.ventes('jour'));
  const detail = !v ? (isError ? 'Total indisponible pour le moment' : 'Chargement…')
    : v.pieces === 0 ? 'Aucune vente confirmée aujourd’hui' : `${pluriel(v.pieces, 'pièce vendue', 'pièces vendues')} aujourd’hui${v.horsSite.pieces ? `, dont ${v.horsSite.pieces} hors du site` : ''}`;
  return (
    <Link to="/admin/ventes" className="mt-2.5 block w-full bg-tendre px-[22px] py-5 no-underline">
      <b className="block font-titre text-[clamp(34px,10vw,46px)] leading-none font-normal">{v ? <Montant montant={v.total} ou="ventes du jour" /> : '…'}</b>
      <span className="mt-1.5 block">{detail}</span>
    </Link>
  );
}

function StockBas({ produits, seuil }: { produits: ProduitAdmin[]; seuil: number }) {
  const bas = stockBas(produits, seuil);
  if (bas.length === 0) return <p>Tout va bien, rien à recommander.</p>;
  return (
    <Liste>
      {bas.map((p) => (
        <Ligne key={p.id} vers={`/admin/produits/${p.id}`} image={couverture(p)} titre={p.nom} details={[taillesBasses(p, seuil).map((v) => `${nomTaille(p, v)} : ${v.stock || 'épuisée'}`).join(' · ')]} />
      ))}
    </Liste>
  );
}

function Promos({ produits }: { produits: ProduitAdmin[] }) {
  if (produits.length === 0) return null;
  return (
    <>
      <Sous>Promos en cours</Sous>
      <Liste>
        {produits.map((p) => (
          <Ligne key={p.id} vers={`/admin/promos/regler?produits=${p.id}`} image={couverture(p)} titre={p.nom} details={[p.promoFin ? `Jusqu’au ${dateLongue(p.promoFin)}` : 'Sans date de fin']} fin={<Etiquette>−{reductionDe(p)} %</Etiquette>} />
        ))}
      </Liste>
    </>
  );
}

function ACompleter({ reglages }: { reglages: ReglagesAdmin }) {
  const n = manquants(reglages.apropos).length;
  if (n === 0) return null;
  return (
    <>
      <Sous>Votre page À propos</Sous>
      <Ligne vers="/admin/apropos" titre={`${pluriel(n, 'information')} à compléter`} details={['Vos clientes aiment savoir à qui elles achètent.']} fin={<Etiquette>Compléter</Etiquette>} />
    </>
  );
}
