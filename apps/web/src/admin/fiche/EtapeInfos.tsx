import { type CategorieAdmin, pourcentage, type ProduitAdmin } from '@gnagnista/shared';
import { useQueryClient } from '@tanstack/react-query';
import { type KeyboardEvent, useState } from 'react';
import { admin } from '../../donnees/admin';
import { ErreurAffichable } from '../../donnees/transport';
import { Bouton, Champ, ChampTexte, cite, GroupePuces, Icone, Puce, toast } from '../../ui';
import { MessageErreur } from '../composants/MessageErreur';
import { messageErreur, requetes, useAction } from '../donnees';
import { entier, jourDe } from '../outils';
import type { Erreurs, Fiche } from './modele';

interface Props { fiche: Fiche; changer: (m: Partial<Fiche>) => void; erreurs: Erreurs; categories: CategorieAdmin[]; autres: ProduitAdmin[] }

export function EtapeInfos({ fiche: f, changer, erreurs, categories, autres }: Props) {
  const [nouvelle, setNouvelle] = useState(false);
  const prix = entier(f.prix);
  const prixPromo = entier(f.prixPromo);
  const reduction = prix && prixPromo ? pourcentage({ prix, prixPromo }) : 0;
  return (
    <section aria-label="Infos" className="grid gap-5 pt-5">
      <Champ label="Nom" forme="carre" value={f.nom} maxLength={80} placeholder="Robe Awa" autoComplete="off" enterKeyHint="next" onChange={(e) => changer({ nom: e.target.value })} erreur={erreurs.nom} />
      <div>
        <p id="categorie" className="mb-1.5 font-semibold">Catégorie</p>
        <GroupePuces nom="Catégorie">
          {categories.map((c) => <Puce key={c.id} active={c.id === f.categorieId} onClick={() => changer({ categorieId: c.id })}>{c.nom}</Puce>)}
          <Puce active={nouvelle} aria-expanded={nouvelle} onClick={() => setNouvelle(!nouvelle)}>+ Nouvelle</Puce>
        </GroupePuces>
        <MessageErreur>{erreurs.categorieId}</MessageErreur>
        {nouvelle && <NouvelleCategorie creee={(c) => { changer({ categorieId: c.id }); setNouvelle(false); }} />}
      </div>
      <div>
        <div className="grid grid-cols-2 items-start gap-3">
          <Champ label="Prix (FCFA)" forme="carre" inputMode="numeric" autoComplete="off" value={f.prix} placeholder="15000" onChange={(e) => changer({ prix: e.target.value.replace(/\D/g, '') })} erreur={erreurs.prix} />
          <Champ label="Prix promo" forme="carre" inputMode="numeric" autoComplete="off" value={f.prixPromo} placeholder="Facultatif" onChange={(e) => changer({ prixPromo: e.target.value.replace(/\D/g, '') })} erreur={erreurs.prixPromo} />
        </div>
        <p aria-live="polite" className="mt-2 min-h-6 font-semibold text-vif">{reduction > 0 && `La cliente verra −${reduction} %, avec l’ancien prix barré`}</p>
        {prixPromo !== null && (
          <div className="mt-2">
            <Champ label="Fin de la promo" forme="carre" type="date" min={jourDe(new Date())} aide="Facultatif. L’ancien prix revient seul après cette date." value={f.promoFin} onChange={(e) => changer({ promoFin: e.target.value })} erreur={erreurs.promoFin} />
          </div>
        )}
      </div>
      <ChampTexte label="Description" aide="Facultatif" maxLength={2000} placeholder="Coupe, occasion, conseils…" value={f.description} onChange={(e) => changer({ description: e.target.value })} />
      <Details f={f} changer={changer} autres={autres} />
    </section>
  );
}

function Details({ f, changer, autres }: { f: Fiche; changer: Props['changer']; autres: ProduitAdmin[] }) {
  const basculer = (id: string) => changer({ lies: f.lies.includes(id) ? f.lies.filter((x) => x !== id) : [...f.lies, id].slice(0, 8) });
  return (
    <details open={!!f.matiere || f.lies.length > 0 || undefined} className="group border-y border-noir/11">
      <summary className="flex min-h-[56px] list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
        Matière et tenue complète
        <span className="transition-transform duration-200 group-open:rotate-45"><Icone nom="plus" /></span>
      </summary>
      <div className="grid gap-5 pb-5">
        <Champ label="Matière" forme="carre" maxLength={120} placeholder="Facultatif" autoComplete="off" value={f.matiere} onChange={(e) => changer({ matiere: e.target.value })} />
        {autres.length > 0 && (
          <div>
            <p className="font-semibold">Compléter la tenue</p>
            <p className="mb-2.5 text-note text-doux">Les articles à proposer avec celui-ci, 8 au plus.</p>
            <GroupePuces nom="Compléter la tenue">{autres.map((p) => <Puce key={p.id} active={f.lies.includes(p.id)} onClick={() => basculer(p.id)}>{p.nom}</Puce>)}</GroupePuces>
          </div>
        )}
      </div>
    </details>
  );
}

function NouvelleCategorie({ creee }: { creee: (c: CategorieAdmin) => void }) {
  const cache = useQueryClient();
  const [nom, setNom] = useState('');
  const [erreur, setErreur] = useState<string>();
  const { lancer, enCours } = useAction((n: string) => admin.creerCategorie(n), {
    change: ['categories'],
    succes: (c) => {
      cache.setQueryData(requetes.categories().queryKey, (l) => [...(l ?? []), c]);
      creee(c);
      toast({ texte: `Catégorie ${cite(c.nom)} créée`, detail: 'Elle est déjà visible dans la boutique' });
    },
    echec: (e) => setErreur((e instanceof ErreurAffichable && e.champs.nom) || messageErreur(e)),
  });
  const creer = () => { setErreur(undefined); if (nom.trim()) lancer(nom.trim()); else setErreur('Donnez un nom à la catégorie.'); };
  const surEntree = (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); if (!enCours) creer(); } };
  return (
    <div className="mt-4 grid gap-2.5">
      <Champ label="Nom de la nouvelle catégorie" forme="carre" autoFocus maxLength={40} placeholder="T-shirts" autoComplete="off" value={nom} onChange={(e) => setNom(e.target.value)} onKeyDown={surEntree} erreur={erreur} />
      <Bouton variante="noir" enCours={enCours} onClick={creer}>Créer la catégorie</Bouton>
    </div>
  );
}
