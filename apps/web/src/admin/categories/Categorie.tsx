import type { CategorieAdmin, LigneGuide, ModifCategorie, ProduitAdmin } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { useParams } from 'react-router';
import { admin } from '../../donnees/admin';
import { ErreurAffichable } from '../../donnees/transport';
import { Bouton, Champ, cite, GroupePuces, Icone, Puce, toast } from '../../ui';
import { Attente, Vide } from '../composants/Attente';
import { BoutonSupprimer } from '../composants/BoutonSupprimer';
import { MessageErreur } from '../composants/MessageErreur';
import { LIEN, Page, Sous, useRetour } from '../composants/Page';
import { useVoirErreur } from '../composants/useVoirErreur';
import { type Domaine, montrerErreur, requetes, useAction, useAnnulation } from '../donnees';
import { ChoixPhoto } from '../medias/ChoixPhoto';
import { usePhoto } from '../medias/usePhoto';
import { pluriel } from '../outils';
import { guideDepart, LIGNE_VIDE, lireGuide } from './guide';

const PARENT = '/admin/categories';

export function Categorie() {
  const { id } = useParams();
  const categories = useQuery(requetes.categories());
  const produits = useQuery(requetes.produits());
  const attente = (contenu: ReactNode) => <Page titre="Catégorie" parent={PARENT}>{contenu}</Page>;
  if (!categories.data) return attente(<Attente requete={categories}>{() => null}</Attente>);
  if (!produits.data) return attente(<Attente requete={produits}>{() => null}</Attente>);
  const c = categories.data.find((x) => x.id === id);
  if (!c) return attente(categories.isFetching ? <p role="status" className="py-8 text-doux">Chargement…</p> : <Vide>Cette catégorie n’existe plus.</Vide>);
  return <Formulaire key={c.id} c={c} toutes={categories.data} siens={produits.data.filter((p) => p.categorieId === c.id)} />;
}

function Formulaire({ c, toutes, siens }: { c: CategorieAdmin; toutes: CategorieAdmin[]; siens: ProduitAdmin[] }) {
  const retour = useRetour(PARENT);
  const annulation = useAnnulation();
  const [nom, setNom] = useState(c.nom);
  const [visible, setVisible] = useState(c.visible);
  const [guide, setGuide] = useState<LigneGuide[]>(c.guideTailles ?? []);
  const [erreurs, setErreurs] = useState<{ nom?: string; guide?: string }>({});
  useVoirErreur(erreurs);
  const photo = usePhoto(c.image);

  const { lancer, enCours } = useAction((m: ModifCategorie) => admin.modifierCategorie(c.id, m), {
    change: ['categories'],
    succes: (apres, m) => {
      const avant: ModifCategorie = {
        ...(m.nom !== undefined && { nom: c.nom }), ...(m.visible !== undefined && { visible: c.visible }),
        ...(m.imageId !== undefined && { imageId: c.image }), ...(m.guideTailles !== undefined && { guideTailles: c.guideTailles }),
      };
      retour();
      toast({ texte: m.nom ? `Catégorie renommée ${cite(apres.nom)}` : `${cite(apres.nom)} est à jour`, detail: m.nom && siens.length ? 'Ses produits ont suivi' : undefined, annuler: annulation(['categories'], () => admin.modifierCategorie(c.id, avant)) });
    },
    echec: (e) => (e instanceof ErreurAffichable && e.champs.nom ? setErreurs({ nom: e.champs.nom }) : montrerErreur(e)),
  });
  const enregistrer = () => {
    const lu = lireGuide(guide);
    if (!nom.trim()) return setErreurs({ nom: 'Écrivez le nom de la catégorie.' });
    if ('erreur' in lu) return setErreurs({ guide: lu.erreur });
    const m: ModifCategorie = {
      ...(nom.trim() !== c.nom && { nom: nom.trim() }), ...(visible !== c.visible && { visible }), ...(photo.change && { imageId: photo.valeur }),
      ...(JSON.stringify(lu.guide) !== JSON.stringify(c.guideTailles) && { guideTailles: lu.guide }),
    };
    if (Object.keys(m).length) lancer(m);
    else retour();
  };

  return (
    <Page titre="Catégorie" parent={PARENT}>
      <div className="mt-2 grid gap-6">
        <Champ label="Nom de la catégorie" forme="carre" autoComplete="off" maxLength={40} value={nom} erreur={erreurs.nom} onChange={(e) => { setErreurs({}); setNom(e.target.value); }} />
        <ChoixPhoto label="Image" sous="Facultatif. C’est la seule photo affichée à côté du nom sur l’accueil." photo={photo} />
        <label className="flex min-h-touche cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="size-[26px] shrink-0 accent-vif" />Visible dans la boutique</label>
      </div>
      <Guide lignes={guide} changer={(l) => { setErreurs({}); setGuide(l); }} proposer={() => guideDepart(siens)} />
      <MessageErreur>{erreurs.guide}</MessageErreur>
      <Bouton large enCours={enCours || photo.envoi?.etat === 'envoi'} onClick={enregistrer} className="mt-7">{photo.envoi?.etat === 'envoi' ? 'Envoi de la photo…' : 'Enregistrer'}</Bouton>
      <Suppression c={c} toutes={toutes} siens={siens} apres={retour} />
    </Page>
  );
}

const CASE = 'min-h-[52px] w-full min-w-0 rounded-champ border-[1.5px] border-noir bg-blanc px-2.5 text-center text-base placeholder:text-doux';

function Guide({ lignes, changer, proposer }: { lignes: LigneGuide[]; changer: (l: LigneGuide[]) => void; proposer: () => LigneGuide[] }) {
  const ecrire = (i: number, m: Partial<LigneGuide>) => changer(lignes.map((l, j) => (j === i ? { ...l, ...m } : l)));
  const champ = (i: number, cle: keyof LigneGuide, nom: string, exemple: string) => (
    <td className="p-0 pr-2"><input aria-label={`${nom}, ligne ${i + 1}`} autoComplete="off" maxLength={20} placeholder={exemple} value={lignes[i]![cle]} onChange={(e) => ecrire(i, { [cle]: e.target.value })} className={CASE} /></td>
  );
  return (
    <section>
      <Sous>Guide des tailles</Sous>
      <p>En centimètres. Vos clientes le voient sur la fiche de chaque article de cette catégorie.</p>
      {lignes.length === 0 ? <button type="button" onClick={() => changer(proposer())} className={`${LIEN} mt-2`}>Remplir un guide</button> : (
        <>
          <table className="mt-3 w-full table-fixed border-separate border-spacing-y-2">
            <thead><tr className="text-note"><th scope="col" className="w-[24%] pr-2">Taille</th><th scope="col" className="pr-2">Poitrine</th><th scope="col" className="pr-2">Hanches</th><th className="w-touche"><span className="sr-only">Retirer</span></th></tr></thead>
            <tbody>
              {lignes.map((l, i) => (
                <tr key={i}>
                  {champ(i, 'taille', 'Taille', 'M')}{champ(i, 'poitrine', 'Poitrine', '89-94')}{champ(i, 'hanches', 'Hanches', '95-100')}
                  <td className="p-0"><button type="button" aria-label={`Retirer la ligne ${l.taille || i + 1}`} onClick={() => changer(lignes.filter((_, j) => j !== i))} className="grid size-touche place-items-center rounded-full hover:bg-voile"><Icone nom="fermer" taille={18} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {lignes.length < 20 && <button type="button" onClick={() => changer([...lignes, LIGNE_VIDE])} className={LIEN}>Ajouter une taille</button>}
        </>
      )}
    </section>
  );
}

function Suppression({ c, toutes, siens, apres }: { c: CategorieAdmin; toutes: CategorieAdmin[]; siens: ProduitAdmin[]; apres: () => void }) {
  const change: Domaine[] = ['categories', 'produits'];
  const annulation = useAnnulation();
  const autres = toutes.filter((x) => x.id !== c.id);
  const [choix, setChoix] = useState(autres[0]?.id);
  const vers = autres.find((x) => x.id === choix) ?? autres[0];
  const jetes = siens.filter((p) => p.statut === 'ARCHIVE').length;

  /** « Annuler » : la catégorie revient avec sa place, son guide, son image et ses articles. */
  const recreer = async () => {
    const neuve = await admin.creerCategorie(c.nom);
    await admin.modifierCategorie(neuve.id, { imageId: c.image, visible: c.visible, guideTailles: c.guideTailles });
    for (const p of siens) await admin.modifierProduit(p.id, { categorieId: neuve.id });
    await admin.ordonnerCategories(toutes.map((x) => (x.id === c.id ? neuve.id : x.id)));
  };
  const { lancer, enCours } = useAction(() => admin.supprimerCategorie(c.id, siens.length ? vers?.id : undefined), {
    change,
    succes: () => {
      apres();
      toast({ texte: `Catégorie ${cite(c.nom)} supprimée`, detail: siens.length ? `${pluriel(siens.length, 'produit')} dans ${cite(vers!.nom)}` : undefined, annuler: annulation(change, recreer) });
    },
  });
  return (
    <section>
      <Sous>Supprimer</Sous>
      {!vers ? <p>C’est votre seule catégorie. Créez-en une autre avant de la supprimer.</p> : (
        <>
          {siens.length === 0 ? <p>Elle est vide, vous pouvez la supprimer sans risque.</p> : (
            <>
              <p>Elle contient {pluriel(siens.length, 'produit')}{jetes > 0 && `, dont ${jetes} dans la corbeille`}. Où {siens.length > 1 ? 'les' : 'le'} ranger ?</p>
              <GroupePuces nom="Ranger dans" className="mt-3">{autres.map((x) => <Puce key={x.id} active={x.id === vers.id} onClick={() => setChoix(x.id)}>{x.nom}</Puce>)}</GroupePuces>
            </>
          )}
          <BoutonSupprimer enCours={enCours} onClick={() => lancer()}>{siens.length ? 'Déplacer et supprimer' : 'Supprimer la catégorie'}</BoutonSupprimer>
        </>
      )}
    </section>
  );
}
