import type { CategorieAdmin, ProduitAdmin } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErreurAffichable } from '../../donnees/transport';
import { Bouton, cite, classes, toast } from '../../ui';
import { Attente } from '../composants/Attente';
import { LIEN, Page } from '../composants/Page';
import { montrerErreur, requetes, useProduit } from '../donnees';
import { reserve } from '../medias/reserve';
import { couverture, horsCorbeille } from '../produits/calculs';
import { Apercu } from './Apercu';
import { brouillon } from './brouillon';
import { EtapeInfos } from './EtapeInfos';
import { EtapePhotos } from './EtapePhotos';
import { EtapeTailles } from './EtapeTailles';
import { useVoirErreur } from '../composants/useVoirErreur';
import { depuisProduit, type Erreurs, erreursDe, type Etape, ETAPES, type Fiche, ficheVide, NOM_ETAPE, type PhotoFiche, stocksDe } from './modele';
import { useEnregistrer } from './useEnregistrer';
import { usePhotos } from './usePhotos';

export function NouvelleFiche() {
  const categories = useQuery(requetes.categories());
  return categories.data ? <Formulaire categories={categories.data} /> : <Page titre="Nouveau produit" parent="/admin/produits"><Attente requete={categories}>{() => null}</Attente></Page>;
}

export function ModifierFiche() {
  const { id } = useParams();
  const categories = useQuery(requetes.categories());
  const produit = useProduit(id);
  if (produit.data === null || produit.data?.statut === 'ARCHIVE') return <Navigate to="/admin/produits" replace />;
  if (produit.data && categories.data) return <Formulaire key={id} categories={categories.data} produit={produit.data} />;
  return (
    <Page titre="Modifier" parent={`/admin/produits/${id}`}>
      <Attente requete={produit}>{() => <Attente requete={categories}>{() => null}</Attente>}</Attente>
    </Page>
  );
}

function Formulaire({ categories, produit }: { categories: CategorieAdmin[]; produit?: ProduitAdmin }) {
  const aller = useNavigate();
  const { data: tous = [] } = useQuery({ ...requetes.produits(), select: horsCorbeille });
  // L'article tel qu'à l'ouverture : on n'enverra que ce qui a changé depuis.
  const [depart, setDepart] = useState(produit);
  const [repris, setRepris] = useState(() => brouillon.lire(produit));
  const vierge = () => (depart ? depuisProduit(depart) : ficheVide(categories[0]?.id));
  const [fiche, setFiche] = useState<Fiche>(() => repris ?? vierge());
  const touchee = useRef(repris !== null);
  const [erreurs, setErreurs] = useState<Erreurs>({});
  useVoirErreur(erreurs);
  const [apercu, setApercu] = useState(false);
  const [attente, setAttente] = useState(false);
  const enregistrer = useEnregistrer(depart);
  const stocks = stocksDe(produit);

  const poser = (f: (avant: Fiche) => Partial<Fiche>) => {
    touchee.current = true;
    setFiche((avant) => ({ ...avant, ...f(avant) }));
  };
  const changer = (f: (avant: Fiche) => Partial<Fiche>) => {
    setErreurs({});
    poser(f);
  };
  // Une photo qui finit de partir ne doit pas effacer les messages d'une autre étape.
  const envoi = usePhotos(fiche.photos, (f) => {
    setErreurs(({ photos: _photos, ...autres }) => autres);
    poser(({ photos }) => ({ photos: f(photos) }));
  });

  // Lue après l'attente des photos : la fiche a pu changer pendant ce temps.
  const derniere = useRef(fiche);
  useEffect(() => { derniere.current = fiche; }, [fiche]);

  const memoirePleine = useRef(false);
  useEffect(() => {
    if (!touchee.current || brouillon.garder(fiche, depart) || memoirePleine.current) return;
    memoirePleine.current = true;
    toast({ texte: 'La mémoire de cet appareil est pleine', detail: 'Terminez cette fiche sans fermer la page.', erreur: true });
  }, [fiche, depart]);

  const [adresse, changerAdresse] = useSearchParams();
  const demandee = ETAPES.find((e) => e === adresse.get('etape')) ?? 'photos';
  // Une adresse ouverte trop loin, ou « Retour » après la publication : la fiche vide recommence au début.
  const etape: Etape = !produit && fiche.photos.length === 0 ? 'photos' : demandee;
  const complet = !produit || produit.statut === 'EN_LIGNE';
  const avant = depart && depuisProduit(depart);
  const verifier = (e: Etape, exiger = complet) => erreursDe(fiche, e, { complet: exiger, avant });

  const montrer = (e: Etape) => {
    changerAdresse({ etape: e }, { replace: !!produit });
    scrollTo({ top: 0 });
  };
  const allerA = (vers: Etape) => {
    // Pour un nouvel article, on n'avance qu'une fois l'étape remplie. Reculer est toujours permis.
    const fautive = produit ? undefined : ETAPES.slice(0, ETAPES.indexOf(vers)).find((e) => Object.keys(verifier(e)).length);
    setErreurs(fautive ? verifier(fautive) : {});
    if ((fautive ?? vers) !== etape) montrer(fautive ?? vers);
  };

  const finir = (p: ProduitAdmin, publie: boolean) => {
    brouillon.effacer(produit?.id);
    touchee.current = false;
    void reserve.effacer(fiche.photos.map((x) => x.cle));
    void (produit ? aller(`/admin/produits/${p.id}`, { replace: true }) : aller('/admin/produits', { replace: true, state: { publie: p.id } }));
    toast({
      image: couverture(p) ?? undefined, texte: publie ? `${p.nom} est en ligne` : `${p.nom} est à jour`,
      action: p.statut === 'EN_LIGNE' ? { texte: 'Voir', faire: () => { void aller(`/produit/${p.slug}`); } } : undefined,
    });
  };

  const soumettre = async (publier: boolean) => {
    const fautive = ETAPES.find((e) => Object.keys(verifier(e, complet || publier)).length);
    if (fautive) {
      setErreurs(verifier(fautive, complet || publier));
      if (fautive !== etape) montrer(fautive);
      return;
    }
    setAttente(true);
    // L'article part dès que la dernière photo est arrivée.
    if (await envoi.attendre()) await envoyer(derniere.current, publier);
    else {
      montrer('photos');
      toast({ texte: 'Une photo n’est pas partie', detail: `Votre fiche est gardée. Touchez ${cite('Réessayer')} sur la photo.`, erreur: true });
    }
    setAttente(false);
  };

  const envoyer = async (complete: Fiche, publier: boolean) => {
    try {
      const r = await enregistrer(complete, publier);
      if ('produit' in r) return finir(r.produit, publier);
      setDepart(r.aRevoir);
      setFiche((f) => ({ ...f, couleurs: depuisProduit(r.aRevoir).couleurs }));
      montrer('tailles');
      toast({ texte: 'Votre premier envoi était bien arrivé', detail: 'Vérifiez le stock, puis enregistrez de nouveau.', erreur: true });
    } catch (e) {
      const champs = e instanceof ErreurAffichable ? e.champs : {};
      const { medias, variantes, ...autres } = champs;
      setErreurs({ ...autres, ...(medias && { photos: medias }), ...(variantes && { tailles: variantes }) });
      if (medias || variantes) montrer(medias ? 'photos' : 'tailles');
      else if (Object.keys(autres).length) montrer('infos');
      montrerErreur(e);
    }
  };

  const oublier = () => {
    const garde = fiche;
    brouillon.effacer(produit?.id);
    touchee.current = false;
    setErreurs({});
    setRepris(null);
    setFiche(vierge());
    if (etape !== 'photos') montrer('photos');
    toast({ texte: produit ? 'Changements oubliés' : 'Brouillon effacé', annuler: () => changer(() => garde) });
  };

  const ordonner = (cles: string[]) => changer(({ photos }) => ({ photos: cles.flatMap((c) => photos.find((p: PhotoFiche) => p.cle === c) ?? []) }));
  const texteAttente = envoi.pretes ? 'Un instant…' : 'Envoi des photos…';
  const rang = ETAPES.indexOf(etape);
  const suivante = ETAPES[rang + 1];

  return (
    <Page
      titre={produit ? 'Modifier' : 'Nouveau produit'} parent={produit ? `/admin/produits/${produit.id}` : '/admin/produits'}
      actions={produit ? (
        <>
          {produit.statut === 'BROUILLON' && <Bouton disabled={attente} onClick={() => { void soumettre(true); }}>Publier</Bouton>}
          <Bouton variante={produit.statut === 'BROUILLON' ? 'contour' : 'vif'} enCours={attente} onClick={() => { void soumettre(false); }}>{attente ? texteAttente : 'Enregistrer'}</Bouton>
        </>
      ) : (
        <>
          {rang > 0 && <Bouton variante="contour" disabled={attente} onClick={() => allerA(ETAPES[rang - 1]!)}>Retour</Bouton>}
          {suivante ? <Bouton onClick={() => allerA(suivante)}>Continuer</Bouton> : <Bouton enCours={attente} onClick={() => { void soumettre(true); }}>{attente ? texteAttente : 'Publier'}</Bouton>}
        </>
      )}
    >
      <nav aria-label="Étapes de la fiche" className="grid grid-cols-3 gap-2">
        {ETAPES.map((e, i) => {
          const allumee = produit ? e === etape : i <= rang;
          return <button key={e} type="button" aria-current={e === etape ? 'step' : undefined} onClick={() => allerA(e)} className={classes('min-h-touche border-t-4 pt-1.5 text-left text-note font-semibold', allumee ? 'border-vif' : 'border-noir/12')}>{NOM_ETAPE[e]}</button>;
        })}
      </nav>
      {repris && (
        <p className="mt-3 flex flex-wrap items-center gap-x-4 text-note">
          {produit ? 'Vos changements non enregistrés sont revenus.' : 'Votre brouillon est revenu.'}
          <button type="button" onClick={oublier} className={LIEN}>{produit ? 'Les oublier' : 'Recommencer'}</button>
        </p>
      )}
      {etape === 'photos' && <EtapePhotos photos={fiche.photos} envoi={envoi} ordonner={ordonner} erreur={erreurs.photos} />}
      {etape === 'infos' && <EtapeInfos fiche={fiche} changer={(m) => changer(() => m)} erreurs={erreurs} categories={categories} autres={tous.filter((p) => p.id !== produit?.id)} />}
      {etape === 'tailles' && (
        <>
          <EtapeTailles fiche={fiche} changer={changer} stocks={stocks} erreur={erreurs.tailles} />
          <button type="button" onClick={() => setApercu(true)} className={LIEN}>Voir l’aperçu</button>
        </>
      )}
      <Apercu ouvert={apercu} fermer={() => setApercu(false)} fiche={fiche} voir={envoi.voir} stocks={stocks} categorie={categories.find((c) => c.id === fiche.categorieId)?.nom ?? ''} />
    </Page>
  );
}
