import { detailTaille, fcfa, NOM_MOYEN, type PeriodeVentes, type VenteHorsSite, type Ventes as Compte } from '@gnagnista/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { admin } from '../../donnees/admin';
import { Bouton, cite, GroupePuces, Montant, Panneau, Puce, toast } from '../../ui';
import { Attente, Vide } from '../composants/Attente';
import { Ligne, Liste } from '../composants/Ligne';
import { Mesure } from '../composants/Mesure';
import { LIEN, Page, Sous } from '../composants/Page';
import { useFiltres } from '../composants/useFiltres';
import { requetes, useAction } from '../donnees';
import { pluriel, quand } from '../outils';
import { couverture } from '../produits/calculs';
import { nomPeriode, pourCent } from './textes';

const PERIODES: { cle: PeriodeVentes; nom: string }[] = [{ cle: 'jour', nom: 'Aujourd’hui' }, { cle: 'semaine', nom: '7 jours' }, { cle: 'mois', nom: 'Ce mois' }, { cle: 'mois-precedent', nom: 'Mois précédent' }];
const COMBIEN = 5;

export function Ventes() {
  const [adresse, regler] = useFiltres();
  const periode = PERIODES.find((p) => p.cle === adresse.get('periode'))?.cle ?? 'jour';
  const ventes = useQuery({ ...requetes.ventes(periode), placeholderData: keepPreviousData });
  return (
    <Page titre="Ventes" parent="/admin/plus">
      <GroupePuces nom="Période" className="mt-1 mb-4">
        {PERIODES.map((p) => <Puce key={p.cle} active={p.cle === periode} onClick={() => regler('periode', p.cle === 'jour' ? '' : p.cle)}>{p.nom}</Puce>)}
      </GroupePuces>
      {/* Pendant la lecture d'une autre période, les anciens chiffres pâlissent : ils ne portent pas encore le bon titre. */}
      <div aria-busy={ventes.isPlaceholderData || undefined} className={ventes.isPlaceholderData ? 'opacity-50' : undefined}>
        <Attente requete={ventes}>{(v) => <Chiffres key={v.periode} v={v} />}</Attente>
      </div>
      <p className="mt-6 text-note text-doux">Une commande compte quand elle est confirmée ou livrée, à la date où vous l’avez confirmée, sans la livraison. Une commande annulée sort du total.</p>
    </Page>
  );
}

function Chiffres({ v }: { v: Compte }) {
  const { site, horsSite } = v;
  return (
    <>
      <section aria-label="Total des ventes" className="bg-vif px-[22px] py-6 text-blanc">
        <b className="block font-titre text-[clamp(40px,12.5vw,64px)] leading-none font-normal"><Montant montant={v.total} ou="ventes" /></b>
        <p className="mt-2">{pluriel(site.commandes, 'commande')} et {pluriel(v.pieces, 'pièce vendue', 'pièces vendues')} {nomPeriode(v)}</p>
        <dl className="mt-4 grid gap-1.5 border-t border-blanc/40 pt-3.5">
          <Part nom="Sur le site" total={site.total} pieces={site.pieces} />
          <Part nom="Hors du site" total={horsSite.total} pieces={horsSite.pieces} />
        </dl>
      </section>
      {v.pieces === 0 ? <Vide>Aucune vente {nomPeriode(v)}. Pour noter une vente faite hors du site, ouvrez un produit et touchez {cite('Vendu')}.</Vide> : (
        <>
          <div className="tablette:grid tablette:grid-cols-2 tablette:gap-x-8">
            <Articles articles={v.articles} />
            <section>
              <Sous>Comment ont-elles payé ?</Sous>
              {site.commandes === 0 ? <Vide>Aucune commande du site {nomPeriode(v)}.</Vide> : (
                <>
                  {([['WAVE', NOM_MOYEN.WAVE], ['ORANGE_MONEY', NOM_MOYEN.ORANGE_MONEY], ['AUTRE', 'À régler avec vous']] as const).map(([cle, nom]) => (
                    <Mesure key={cle} nom={<>{nom}<span className="block text-note text-doux">{pluriel(site.moyens[cle].commandes, 'commande')}</span></>} n={site.moyens[cle].total} sur={site.total} texte={<>{fcfa(site.moyens[cle].total)}<span className="block text-right text-note font-medium text-doux">{pourCent(site.moyens[cle].total, site.total)}</span></>} />
                  ))}
                  <p className="text-note text-doux">Pour les commandes du site, selon le choix de la cliente.</p>
                </>
              )}
            </section>
          </div>
          {horsSite.ventes.length > 0 && <HorsSite ventes={horsSite.ventes} />}
        </>
      )}
    </>
  );
}

const Part = ({ nom, total, pieces }: { nom: string; total: number; pieces: number }) => (
  <div className="flex items-baseline justify-between gap-3">
    <dt>{nom} <span className="block text-note">{pluriel(pieces, 'pièce')}</span></dt>
    <dd className="shrink-0 text-[19px] font-bold tabular-nums">{fcfa(total)}</dd>
  </div>
);

function Articles({ articles }: { articles: Compte['articles'] }) {
  const [tous, setTous] = useState(false);
  const { data: produits } = useQuery(requetes.produits());
  return (
    <section>
      <Sous>Articles les plus vendus</Sous>
      {articles.slice(0, tous ? undefined : COMBIEN).map((a) => {
        const p = produits?.find((x) => x.id === a.produitId);
        return (
          <Ligne
            key={a.produitId ?? a.nom} vers={p && p.statut !== 'ARCHIVE' ? `/admin/produits/${p.id}` : undefined} image={p ? couverture(p) : null} titre={a.nom} details={[fcfa(a.total)]}
            fin={<span className="shrink-0 text-right"><b className="block font-titre text-[26px] leading-none font-normal tabular-nums">{a.pieces}</b><span className="text-note text-doux">{a.pieces > 1 ? 'pièces' : 'pièce'}</span></span>}
          />
        );
      })}
      {!tous && articles.length > COMBIEN && <button type="button" onClick={() => setTous(true)} className={`${LIEN} mt-2`}>Voir les {articles.length} articles</button>}
    </section>
  );
}

const decrire = (v: VenteHorsSite) => [detailTaille(v.taille), v.couleur].filter(Boolean).join(', ');

function HorsSite({ ventes }: { ventes: VenteHorsSite[] }) {
  const [combien, setCombien] = useState(10);
  const [choisie, setChoisie] = useState<VenteHorsSite | null>(null);
  const { lancer, enCours } = useAction((v: VenteHorsSite) => admin.annulerVente(v.id), {
    change: ['ventes', 'produits', 'alertes'],
    succes: () => { setChoisie(null); toast({ texte: 'Vente annulée', detail: 'La pièce est revenue en stock' }); },
  });
  return (
    <section>
      <Sous>Vendu hors du site</Sous>
      <Liste>
        {ventes.slice(0, combien).map((v) => (
          <Ligne
            key={v.id} titre={v.nom} details={[<span className="block first-letter:uppercase">{decrire(v)}</span>, `${fcfa(v.prixUnitaire)}${v.promo ? ', en promo' : ''}`, quand(v.creeLe)]}
            fin={<button type="button" aria-label={`Annuler la vente : ${v.nom}, ${decrire(v)}`} onClick={() => setChoisie(v)} className={`${LIEN} shrink-0`}>Annuler</button>}
          />
        ))}
      </Liste>
      {ventes.length > combien && <button type="button" onClick={() => setCombien(combien + 20)} className={`${LIEN} mt-2`}>Voir la suite</button>}
      <Panneau
        ouvert={choisie !== null} fermer={() => setChoisie(null)} titre="Annuler cette vente ?" forme="feuille"
        pied={<div className="grid gap-2.5"><Bouton large enCours={enCours} onClick={() => { if (choisie) lancer(choisie); }}>Oui, annuler la vente</Bouton><Bouton large variante="contour" onClick={() => setChoisie(null)}>Garder la vente</Bouton></div>}
      >
        {choisie && <p><b>{choisie.nom}</b>, {decrire(choisie)}, {fcfa(choisie.prixUnitaire)}. La vente sort du total et la pièce revient en stock.</p>}
      </Panneau>
    </section>
  );
}
