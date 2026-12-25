import type { ProduitAdmin } from '@gnagnista/shared';
import { useId } from 'react';
import { Champ, ChampTexte } from '../../ui';
import { Interrupteur } from '../composants/Interrupteur';
import { Vignette } from '../composants/Ligne';
import { MessageErreur } from '../composants/MessageErreur';
import { LIEN, Sous } from '../composants/Page';
import { ChoixPhoto } from '../medias/ChoixPhoto';
import { couverture } from '../produits/calculs';
import { etatCourt, raisonsCachees } from './duos';
import { PlacerBoutons } from './PlacerBoutons';
import type { Duos, DuoSaisi } from './useDuos';

/** `erreurs` : par chemin, comme « duos.0.nom ». `produits` : absent tant que la liste n'est pas lue. */
interface Props { d: Duos; produits: ProduitAdmin[] | undefined; erreurs: Record<string, string>; touche: () => void }

export function SectionADeux({ d, produits, erreurs, touche }: Props) {
  const { visible, titre, phrase } = d.textes;
  return (
    <section aria-label="À porter à deux">
      <Sous>À porter à deux</Sous>
      <p>Deux articles qui vont ensemble, montrés sur l’accueil. Deux duos au plus.</p>
      <div className="mt-3 grid gap-5">
        <Interrupteur actif={visible} changer={(v) => d.ecrire({ visible: v })}>Montrer cette section</Interrupteur>
        {!visible && <p className="-mt-3 text-note text-doux">La section est cachée. Vos duos restent gardés ici.</p>}
        <Champ label="Titre de la section" forme="carre" autoComplete="off" maxLength={40} value={titre} erreur={erreurs.titre} onChange={(e) => { touche(); d.ecrire({ titre: e.target.value }); }} />
        <ChampTexte label="Phrase de la section" rows={3} maxLength={200} value={phrase} erreur={erreurs.phrase} onChange={(e) => { touche(); d.ecrire({ phrase: e.target.value }); }} />
      </div>
      {visible && d.duos.length === 0 && <p className="mt-4 bg-voile px-4 py-3.5 text-[15px]">Sans duo, la section reste cachée sur l’accueil.</p>}
      <ul>
        {d.duos.map((duo, i) => (
          <CarteDuo key={duo.cle} duo={duo} rang={i + 1} d={d} produits={produits} touche={touche} erreurNom={erreurs[`duos.${i}.nom`]} erreurProduits={erreurs[`duos.${i}.produits`]} />
        ))}
      </ul>
      {d.ajouter && <button type="button" onClick={() => { touche(); d.ajouter?.(); }} className={`${LIEN} mt-2`}>Ajouter un duo</button>}
    </section>
  );
}

interface PropsCarte { duo: DuoSaisi; rang: number; d: Duos; produits: ProduitAdmin[] | undefined; touche: () => void; erreurNom?: string; erreurProduits?: string }

function CarteDuo({ duo: { cle, nom, produits: choisis, photo, points }, rang, d, produits, touche, erreurNom, erreurProduits }: PropsCarte) {
  const nomDe = (i: 0 | 1) => produits?.find((p) => p.id === choisis[i])?.nom ?? `article ${i + 1}`;
  const raisons = produits ? raisonsCachees(choisis, photo.image, produits) : [];
  const choisir = (i: 0 | 1, id: string) => { touche(); d.choisir(cle, i ? [choisis[0], id] : [id, choisis[1]]); };
  return (
    <li aria-label={`Duo ${rang}`} className="grid gap-5 border-b border-noir/11 py-6">
      {raisons.length > 0 && (
        <div role="status" className="border-l-4 border-vif bg-voile px-4 py-3.5 text-[15px]">
          <p className="font-semibold">Ce duo ne se montre pas sur l’accueil</p>
          {raisons.map((r) => <p key={r} className="mt-1">{r}</p>)}
        </div>
      )}
      <Champ label={`Nom du duo ${rang}`} forme="carre" autoComplete="off" maxLength={30} placeholder="Rouge et marine" value={nom} erreur={erreurNom} onChange={(e) => { touche(); d.nommer(cle, e.target.value); }} />
      <div>
        <div className="grid gap-4 tablette:grid-cols-2 tablette:gap-x-8">
          {([0, 1] as const).map((i) => <ChoixArticle key={i} label={`Article ${i + 1}`} valeur={choisis[i]} autre={choisis[i ? 0 : 1]} produits={produits} choisir={(id) => choisir(i, id)} />)}
        </div>
        <MessageErreur>{erreurProduits}</MessageErreur>
      </div>
      <div className="grid gap-5 tablette:grid-cols-2 tablette:gap-x-8">
        <ChoixPhoto label="Photo des deux tenues ensemble" aide="Facultatif. Sans elle, les photos des deux articles se montrent côte à côte." photo={photo} />
        {photo.image && <PlacerBoutons key={photo.image} image={photo.image} points={points} noms={[nomDe(0), nomDe(1)]} changer={(p) => d.placer(cle, p)} />}
      </div>
      <button type="button" aria-label={`Retirer le duo ${rang}`} onClick={() => d.retirer(cle)} className={`${LIEN} justify-self-start`}>Retirer ce duo</button>
    </li>
  );
}

function ChoixArticle({ label, valeur, autre, produits = [], choisir }: { label: string; valeur: string; autre: string; produits?: ProduitAdmin[]; choisir: (id: string) => void }) {
  const id = useId();
  const choisi = produits.find((p) => p.id === valeur);
  // L'article déjà pris dans ce duo n'est pas proposé une deuxième fois. La corbeille non plus, sauf s'il y est parti après coup.
  const possibles = produits.filter((p) => p.id === valeur || (p.id !== autre && p.statut !== 'ARCHIVE'));
  const options = (enLigne: boolean) => possibles.filter((p) => (p.statut === 'EN_LIGNE') === enLigne).map((p) => <option key={p.id} value={p.id}>{p.nom}{etatCourt(p)}</option>);
  const [visibles, autres] = [options(true), options(false)];
  return (
    <div className="flex items-end gap-3.5">
      <Vignette src={choisi && couverture(choisi)} />
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="font-semibold">{label}</label>
        <select id={id} value={valeur} onChange={(e) => choisir(e.target.value)} className="mt-1.5 min-h-[52px] w-full rounded-champ border-[1.5px] border-noir bg-blanc px-3 text-base">
          <option value="">Choisir un article</option>
          {valeur && !choisi && <option value={valeur}>Article supprimé</option>}
          {visibles.length > 0 && <optgroup label="En ligne">{visibles}</optgroup>}
          {autres.length > 0 && <optgroup label="Pas en ligne">{autres}</optgroup>}
        </select>
      </div>
    </div>
  );
}
