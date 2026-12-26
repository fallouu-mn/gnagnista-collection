import { fcfa, pourcentage, type ProduitAdmin, type Promo, PROMO_SANS_FIN } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { admin } from '../../donnees/admin';
import { ErreurAffichable } from '../../donnees/transport';
import { Bouton, Champ, GroupePuces, Puce, toast } from '../../ui';
import { Attente } from '../composants/Attente';
import { BoutonSupprimer } from '../composants/BoutonSupprimer';
import { DernierJour } from '../composants/DernierJour';
import { Vignette } from '../composants/Ligne';
import { MessageErreur } from '../composants/MessageErreur';
import { LIEN, Page, Sous } from '../composants/Page';
import { Recherche } from '../composants/Recherche';
import { useVoirErreur } from '../composants/useVoirErreur';
import { montrerErreur, requetes, useAction, useAnnulation } from '../donnees';
import { entier, pluriel } from '../outils';
import { chercher, couverture, enPromo, horsCorbeille } from '../produits/calculs';
import { type ErreursPromo, lirePromo, prixApres, promoAvant, saisieDepart } from './modele';

const REDUCTIONS = ['10', '20', '30', '50'];

export function ReglerPromo() {
  const produits = useQuery({ ...requetes.produits(), select: horsCorbeille });
  const [adresse] = useSearchParams();
  const demandes = adresse.get('produits')?.split(',') ?? [];
  return produits.data
    ? <Reglage tous={produits.data} depart={produits.data.filter((p) => demandes.includes(p.id))} prix={adresse.get('prix')?.replace(/\D/g, '')} />
    : <Page titre="Promo" parent="/admin/promos"><Attente requete={produits}>{() => null}</Attente></Page>;
}

/** `prix` : « Annuler » ramène ici une ancienne promo sans date. Il ne manque plus que son dernier jour. */
function Reglage({ tous, depart, prix }: { tous: ProduitAdmin[]; depart: ProduitAdmin[]; prix?: string }) {
  const aller = useNavigate();
  const annulation = useAnnulation();
  const [saisie, setSaisie] = useState(() => saisieDepart(depart, { prix }));
  const [libre, setLibre] = useState(false);
  const [tousVisibles, setTousVisibles] = useState(depart.length === 0);
  const [mots, setMots] = useState('');
  const [erreurs, setErreurs] = useState<ErreursPromo>(prix ? { fin: PROMO_SANS_FIN } : {});
  useVoirErreur(erreurs);
  const changer = (m: Partial<typeof saisie>) => { setErreurs({}); setSaisie((avant) => ({ ...avant, ...m })); };

  const choisis = tous.filter((p) => saisie.produits.includes(p.id));
  const seule = depart.length === 1 && enPromo(depart[0]!) ? depart[0]! : undefined;
  const basculer = (id: string) => changer({ produits: saisie.produits.includes(id) ? saisie.produits.filter((x) => x !== id) : [...saisie.produits, id] });
  const visibles = tousVisibles ? chercher(tous, mots, () => '') : depart;

  const remettre = async (avant: ProduitAdmin[]) => {
    const sansDate = avant.filter((p) => promoAvant(p) === null);
    const remis: ProduitAdmin[] = [];
    for (const p of avant) { const m = promoAvant(p); if (m) remis.push(await admin.modifierProduit(p.id, m)); }
    if (sansDate.length) await aller(`/admin/promos/regler?produits=${sansDate.map((p) => p.id).join()}${sansDate.length === 1 ? `&prix=${sansDate[0]!.prixPromo}` : ''}`);
    return remis;
  };
  const terminer = (avant: ProduitAdmin[], texte: string, detail?: string) => {
    void aller('/admin/promos', { replace: true });
    toast({ texte, detail, image: avant.length === 1 ? (couverture(avant[0]!) ?? undefined) : undefined, annuler: annulation(['produits', 'alertes'], () => remettre(avant)) });
  };
  const lancement = useAction((p: Promo) => admin.mettreEnPromo(p), {
    change: ['produits', 'alertes'],
    succes: (changes) => terminer(choisis, changes.length === 1 ? `${changes[0]!.nom} : ${fcfa(changes[0]!.prixPromo!)}` : `${changes.length} articles en promo`, 'Vos clientes le voient déjà'),
    echec: (e) => { if (e instanceof ErreurAffichable) setErreurs(e.champs); montrerErreur(e); },
  });
  const arret = useAction((p: ProduitAdmin) => admin.modifierProduit(p.id, { prixPromo: null }), {
    change: ['produits', 'alertes'], succes: (_, p) => terminer([p], `Promo arrêtée : ${p.nom}`, `Le prix revient à ${fcfa(p.prix)}`),
  });
  const enCours = lancement.enCours || arret.enCours;
  const valider = () => {
    const lu = lirePromo(saisie, tous);
    if ('promo' in lu) lancement.lancer(lu.promo);
    else setErreurs(lu.erreurs);
  };

  const apres = choisis.length === 1 ? prixApres(saisie, choisis[0]!) : null;
  const reduction = saisie.mode === 'pourcentage' ? (entier(saisie.pourcentage) ?? 0) : apres ? pourcentage({ prix: choisis[0]!.prix, prixPromo: apres }) : 0;
  const vue = reduction > 0 && reduction <= 90 ? `−${reduction} %` : '';
  return (
    <Page titre={seule ? 'Modifier la promo' : 'Nouvelle promo'} parent="/admin/promos" actions={<Bouton enCours={enCours} onClick={valider}>{seule && choisis.length === 1 ? 'Enregistrer' : choisis.length ? `Mettre ${pluriel(choisis.length, 'article')} en promo` : 'Mettre en promo'}</Bouton>}>
      <Sous>La réduction</Sous>
      <GroupePuces nom="Réduction">
        {REDUCTIONS.map((r) => <Puce key={r} active={saisie.mode === 'pourcentage' && !libre && saisie.pourcentage === r} onClick={() => { setLibre(false); changer({ mode: 'pourcentage', pourcentage: r }); }}>−{r} %</Puce>)}
        <Puce active={saisie.mode === 'pourcentage' && libre} onClick={() => { setLibre(true); changer({ mode: 'pourcentage', pourcentage: '' }); }}>Autre %</Puce>
        <Puce active={saisie.mode === 'prix'} onClick={() => changer({ mode: 'prix' })}>Un prix</Puce>
      </GroupePuces>
      {saisie.mode === 'pourcentage' && libre && <div className="mt-4"><Champ label="Réduction en %" forme="carre" inputMode="numeric" autoComplete="off" autoFocus maxLength={2} placeholder="15" value={saisie.pourcentage} onChange={(e) => changer({ pourcentage: e.target.value.replace(/\D/g, '') })} erreur={erreurs.pourcentage} /></div>}
      {saisie.mode === 'prix' && <div className="mt-4"><Champ label="Prix promo (FCFA)" forme="carre" inputMode="numeric" autoComplete="off" placeholder="15000" value={saisie.prix} onChange={(e) => changer({ prix: e.target.value.replace(/\D/g, '') })} erreur={erreurs.prixPromo} /></div>}
      {!(saisie.mode === 'pourcentage' && libre) && <MessageErreur>{erreurs.pourcentage}</MessageErreur>}
      <p aria-live="polite" className="mt-2 min-h-6 font-semibold text-vif">{apres ? `La cliente verra ${fcfa(apres)} au lieu de ${fcfa(choisis[0]!.prix)}${vue && `, soit ${vue}`}` : vue && `La cliente verra ${vue}, avec l’ancien prix barré`}</p>

      <div className="mt-3">
        <DernierJour valeur={saisie.fin} changer={(fin) => changer({ fin })} erreur={erreurs.fin} />
      </div>

      <Sous>{tousVisibles ? 'Les articles' : depart.length > 1 ? 'Les articles choisis' : 'L’article'}</Sous>
      <MessageErreur>{erreurs.produits}</MessageErreur>
      {tous.length === 0 && <p>Ajoutez d’abord un produit.</p>}
      {tousVisibles && tous.length > 8 && <Recherche nom="Chercher un article" valeur={mots} changer={setMots} />}
      <ul className="tablette:grid tablette:grid-cols-2 tablette:gap-x-8">
        {visibles.map((p) => {
          const nouveau = saisie.produits.includes(p.id) ? prixApres(saisie, p) : null;
          return (
            <li key={p.id}>
              <label className="flex min-h-[60px] cursor-pointer items-center gap-3.5 border-b border-noir/11 py-3 has-focus-visible:outline-3 has-focus-visible:outline-vif">
                <Vignette src={couverture(p)} />
                <span className="min-w-0 flex-1"><b className="block wrap-break-word">{p.nom}</b><span className="block text-note text-doux">{nouveau ? <><b className="font-semibold text-vif">{fcfa(nouveau)}</b> au lieu de {fcfa(p.prix)}</> : <>{fcfa(p.prix)}{enPromo(p) && ', déjà en promo'}</>}</span></span>
                <input type="checkbox" checked={saisie.produits.includes(p.id)} onChange={() => basculer(p.id)} className="size-[26px] shrink-0 accent-vif outline-none" />
              </label>
            </li>
          );
        })}
      </ul>
      {!tousVisibles && <button type="button" onClick={() => setTousVisibles(true)} className={`${LIEN} mt-3`}>Ajouter d’autres articles</button>}
      {seule && <BoutonSupprimer enCours={enCours} onClick={() => arret.lancer(seule)}>Arrêter la promo</BoutonSupprimer>}
    </Page>
  );
}
