import type { Statistiques } from '@gnagnista/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { GroupePuces, Puce } from '../../ui';
import { Attente, Vide } from '../composants/Attente';
import { Etiquette, Ligne, Liste } from '../composants/Ligne';
import { LIEN, Page, Sous } from '../composants/Page';
import { requetes } from '../donnees';
import { dateLongue, JOUR, jourDe, pluriel, quand } from '../outils';
import { Barres } from './Barres';
import { Ecart } from './Ecart';
import { nomProvenance, type Periode, PROVENANCES, venue } from './textes';

const PERIODES: { jours: Periode; nom: string }[] = [{ jours: 1, nom: 'Aujourd’hui' }, { jours: 7, nom: '7 jours' }, { jours: 30, nom: '30 jours' }];

export function Visites() {
  // Période et filtres dans l'adresse : au retour d'une visiteuse, l'écran est comme on l'a laissé.
  const [adresse, changerAdresse] = useSearchParams();
  const jours = PERIODES.find((p) => String(p.jours) === adresse.get('jours'))?.jours ?? 7;
  const regler = (cle: string, valeur: string) => changerAdresse((avant) => {
    const a = new URLSearchParams(avant);
    if (valeur) a.set(cle, valeur);
    else a.delete(cle);
    return a;
  }, { replace: true, preventScrollReset: true });
  const statistiques = useQuery({ ...requetes.statistiques(jours), placeholderData: keepPreviousData });
  return (
    <Page titre="Visites" parent="/admin/plus">
      <GroupePuces nom="Période" className="mt-1 mb-4">
        {PERIODES.map((p) => <Puce key={p.jours} active={p.jours === jours} onClick={() => regler('jours', p.jours === 7 ? '' : String(p.jours))}>{p.nom}</Puce>)}
      </GroupePuces>
      <Attente requete={statistiques}>{(s) => <Chiffres s={s} />}</Attente>
      <Journal adresse={adresse} regler={regler} />
    </Page>
  );
}

function Chiffres({ s }: { s: Statistiques }) {
  return (
    <>
      <section aria-label="Visiteuses" className="bg-vif px-[22px] py-6 text-blanc">
        <div className="grid grid-cols-[1fr_auto] items-end gap-3.5">
          <p>
            <b className="block font-titre text-[64px] leading-[.9] font-normal">{s.visiteuses}</b>
            {s.visiteuses > 1 ? 'visiteuses' : 'visiteuse'} {s.jours === 1 ? 'aujourd’hui' : `sur ${s.jours} jours`}
            <Ecart s={s} />
          </p>
          {s.jours === 7 && <Barres jours={s.parJour} />}
        </div>
        {s.jours === 30 && <div className="mt-5"><Barres jours={s.parJour} large /></div>}
      </section>
      {s.jours > 1 && s.visiteuses > 0 && (
        <details className="mt-2">
          <summary className={`${LIEN} cursor-pointer`}>Voir chaque jour</summary>
          <ul className="tablette:columns-2 tablette:gap-x-8">
            {[...s.parJour].reverse().map((j) => <li key={j.jour} className="flex justify-between border-b border-noir/11 py-2.5"><span>{dateLongue(`${j.jour}T12:00:00Z`)}</span><b className="tabular-nums">{j.visiteuses}</b></li>)}
          </ul>
          <p className="mt-2 text-note text-doux">Une cliente venue plusieurs jours compte chaque jour ici, mais une seule fois dans le total.</p>
        </details>
      )}
      {s.visiteuses === 0 ? <Vide>Aucune visite sur cette période. Partagez le lien de votre boutique sur TikTok, Snapchat ou WhatsApp.</Vide> : (
        <>
          <div className="tablette:grid tablette:grid-cols-2 tablette:gap-x-8">
            <section>
              <Sous>Jusqu’où vont-elles ?</Sous>
              <Mesure nom="Ont ouvert le site" n={s.visiteuses} sur={s.visiteuses} />
              <Mesure nom="Ont regardé un produit" n={s.parcours.produitVu} sur={s.visiteuses} />
              <Mesure nom="Ont rempli un panier" n={s.parcours.panier} sur={s.visiteuses} />
              <Mesure nom="Ont ouvert WhatsApp" n={s.parcours.whatsapp} sur={s.visiteuses} />
            </section>
            <section>
              <Sous>D’où viennent-elles ?</Sous>
              {s.provenances.map((p) => <Mesure key={p.nom} nom={nomProvenance(p.nom)} n={p.visiteuses} sur={s.visiteuses} />)}
            </section>
          </div>
          {s.produits.length > 0 && <Produits produits={s.produits} />}
        </>
      )}
    </>
  );
}

/** Une longueur par ligne, toutes sur la même échelle, avec le nombre écrit. */
function Mesure({ nom, n, sur }: { nom: string; n: number; sur: number }) {
  return (
    <div className="my-3.5">
      <p className="flex justify-between gap-3"><span>{nom}</span><b className="tabular-nums">{n}</b></p>
      <div aria-hidden="true" className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-voile"><span className="block h-full bg-ruban" style={{ width: `${Math.min(100, (n / Math.max(1, sur)) * 100)}%` }} /></div>
    </div>
  );
}

const TRIS = [{ cle: 'vues', nom: 'Les plus vus' }, { cle: 'ajouts', nom: 'Mis au panier' }, { cle: 'commandes', nom: 'Commandés' }] as const;

function Produits({ produits }: { produits: Statistiques['produits'] }) {
  const [tri, setTri] = useState<(typeof TRIS)[number]['cle']>('vues');
  const [tous, setTous] = useState(false);
  const tries = produits.filter((p) => p[tri] > 0).sort((a, b) => b[tri] - a[tri]);
  return (
    <section>
      <Sous>Vos produits</Sous>
      <GroupePuces nom="Classer par">{TRIS.map((t) => <Puce key={t.cle} active={t.cle === tri} onClick={() => setTri(t.cle)}>{t.nom}</Puce>)}</GroupePuces>
      <div className="mt-2">
        {tries.length === 0 ? <Vide>Aucun produit pour le moment.</Vide> : (
          <Liste>
            {tries.slice(0, tous ? undefined : 5).map((p) => (
              <Ligne key={p.id} vers={`/admin/produits/${p.id}`} titre={p.nom} details={[`${pluriel(p.vues, 'vue')}, ${pluriel(p.ajouts, 'ajout')} au panier, ${pluriel(p.commandes, 'commande')}`]} fin={<b className="font-titre text-[26px] font-normal tabular-nums">{p[tri]}</b>} />
            ))}
          </Liste>
        )}
      </div>
      {!tous && tries.length > 5 && <button type="button" onClick={() => setTous(true)} className={`${LIEN} mt-2`}>Voir les {tries.length} produits</button>}
    </section>
  );
}

const CASE = 'mt-1.5 min-h-[52px] w-full min-w-0 rounded-champ border-[1.5px] border-noir bg-blanc px-3 text-base font-normal';
const PAR_PAGE = 20;
const ilYA = (jours: number) => jourDe(new Date(Date.now() - jours * JOUR));

function Journal({ adresse, regler }: { adresse: URLSearchParams; regler: (cle: string, valeur: string) => void }) {
  const jour = /^\d{4}-\d{2}-\d{2}$/.exec(adresse.get('jour') ?? '')?.[0] ?? '';
  const provenance = PROVENANCES.find((p) => p === adresse.get('provenance')) ?? '';
  const panier = adresse.get('panier') === '1';
  const [combien, setCombien] = useState(PAR_PAGE);
  const visiteuses = useQuery({ ...requetes.visiteuses({ ...(jour && { jour }), ...(provenance && { provenance }), ...(panier && { panierSansCommande: true }) }), placeholderData: keepPreviousData });
  const filtrer = (cle: string, valeur: string) => { setCombien(PAR_PAGE); regler(cle, valeur); };
  const filtre = jour || provenance || panier;
  return (
    <section>
      <Sous>Journal</Sous>
      <div className="grid grid-cols-2 gap-3">
        <label className="font-semibold">Jour<input type="date" value={jour} min={ilYA(30)} max={ilYA(0)} onChange={(e) => filtrer('jour', e.target.value)} className={CASE} /></label>
        <label className="font-semibold">Provenance
          <select value={provenance} onChange={(e) => filtrer('provenance', e.target.value)} className={CASE}>
            <option value="">Toutes</option>
            {PROVENANCES.map((p) => <option key={p} value={p}>{nomProvenance(p)}</option>)}
          </select>
        </label>
      </div>
      <Puce active={panier} onClick={() => filtrer('panier', panier ? '' : '1')} className="mt-3 mb-1">Panier rempli sans commande</Puce>
      <Attente requete={visiteuses}>
        {(liste) => liste.length === 0 ? <Vide>{filtre ? 'Aucune visite avec ces filtres.' : 'Aucune visite pour le moment.'}</Vide> : (
          <>
            <Liste>
              {liste.slice(0, combien).map((v) => (
                <Ligne key={v.id} vers={`/admin/visites/${v.id}`} titre={`Visiteuse ${v.numero}`} details={[<span className="block first-letter:uppercase">{venue(v)}</span>, quand(v.derniere)]} fin={v.panierSansCommande && <Etiquette>Panier sans commande</Etiquette>} />
              ))}
            </Liste>
            {liste.length > combien && <button type="button" onClick={() => setCombien(combien + PAR_PAGE)} className={`${LIEN} mt-2`}>Voir la suite</button>}
          </>
        )}
      </Attente>
      <p className="mt-5 text-note text-doux">Vos propres visites ne comptent pas. Le site compte des appareils : une personne qui vient avec deux téléphones compte deux fois. Le journal s’efface après 30 jours, seuls les totaux restent.</p>
    </section>
  );
}
