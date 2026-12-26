import { type ProduitAdmin, type VideoAdmin, VIDEO_ARTICLES_MAX } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Link, useParams } from 'react-router';
import { admin } from '../../donnees/admin';
import { ErreurAffichable } from '../../donnees/transport';
import { Bouton, Champ, classes, toast } from '../../ui';
import { Attente, Vide } from '../composants/Attente';
import { BoutonSupprimer } from '../composants/BoutonSupprimer';
import { Vignette } from '../composants/Ligne';
import { MessageErreur } from '../composants/MessageErreur';
import { LIEN, Page, Sous, useRetour } from '../composants/Page';
import { Recherche } from '../composants/Recherche';
import { useVoirErreur } from '../composants/useVoirErreur';
import { montrerErreur, requetes, useAction, useAnnulation } from '../donnees';
import { chercher, couverture, horsCorbeille } from '../produits/calculs';
import { enRetard, nomVideo, type Saisie, saisieDe } from './modele';
import { type EtatEnvoi, useEnvoiVideo } from './useEnvoiVideo';

const PARENT = '/admin/videos';
const CADRE = 'aspect-9/16 w-[104px] shrink-0 bg-voile object-cover';

export function NouvelleVideo() {
  const { etat, apercu, choisir, reessayer } = useEnvoiVideo();
  const aChoisir = etat.etat === 'choix' || etat.etat === 'refus' || etat.etat === 'lecture';
  const choix = (
    <>
      <p className="font-semibold">30 secondes maximum.</p>
      <p className="mt-1">Pour une belle image, choisissez la vidéo d’origine, dans votre galerie.</p>
      <MessageErreur>{etat.etat === 'refus' ? etat.message : undefined}</MessageErreur>
      <label className="mt-4 flex min-h-[72px] cursor-pointer items-center justify-center gap-3 border-2 border-dashed border-ruban bg-voile p-3 font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-vif">
        {etat.etat === 'lecture' ? 'Ouverture de la vidéo…' : <><span aria-hidden="true" className="font-titre text-[36px] leading-none font-normal text-vif">+</span>{etat.etat === 'refus' ? 'Choisir une autre vidéo' : 'Choisir une vidéo'}</>}
        <input type="file" accept="video/*" aria-label="Choisir une vidéo" disabled={etat.etat === 'lecture'} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void choisir(f); }} />
      </label>
    </>
  );
  if (aChoisir) return <Page titre="Nouvelle vidéo" parent={PARENT}>{choix}</Page>;
  return (
    <Formulaire titre="Nouvelle vidéo" video={etat.etat === 'arrivee' ? etat.video : null} attente={etat.etat === 'echec' ? 'La vidéo n’est pas partie' : 'Envoi de la vidéo…'} arretee={etat.etat === 'echec'}>
      <div className="flex gap-4">
        {/* « #t » : sans lui, iPhone laisse un cadre vide. */}
        {apercu ? <video src={`${apercu}#t=0.5`} muted playsInline preload="metadata" aria-label="Votre vidéo" className={CADRE} /> : <span aria-hidden="true" className={CADRE} />}
        <Avancement etat={etat} reessayer={reessayer} />
      </div>
    </Formulaire>
  );
}

function Avancement({ etat, reessayer }: { etat: EtatEnvoi; reessayer: () => void }) {
  if (etat.etat === 'echec') return <div><p role="alert" className="font-medium text-erreur">{etat.message}</p><Bouton variante="noir" className="mt-3" onClick={reessayer}>Réessayer</Bouton></div>;
  if (etat.etat === 'arrivee') return <p role="status" className="font-semibold">Vidéo envoyée. <span className="font-normal">Choisissez ses articles, puis publiez.</span></p>;
  const part = etat.etat === 'envoi' ? Math.floor(etat.part * 100) : 100;
  return (
    <div className="min-w-0 flex-1">
      <p className="font-semibold tabular-nums">{etat.etat === 'envoi' ? `Envoi : ${part} %` : 'Vérification…'}</p>
      <span role="progressbar" aria-label="Envoi de la vidéo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={part} className="mt-2 block h-2.5 overflow-hidden rounded-full bg-voile">
        <span className="block h-full origin-left bg-vif transition-transform duration-200" style={{ transform: `scaleX(${part / 100})` }} />
      </span>
      <p role="status" className="mt-2 text-note text-doux">{etat.etat === 'envoi' && etat.coupe ? 'La connexion a coupé. L’envoi reprend tout seul.' : 'Restez sur cet écran. Vous pouvez déjà remplir la suite.'}</p>
    </div>
  );
}

const attente = (contenu: ReactNode) => <Page titre="Vidéo" parent={PARENT}>{contenu}</Page>;

export function ModifierVideo() {
  const { id } = useParams();
  const videos = useQuery(requetes.videos());
  const v = videos.data?.find((x) => x.id === id);
  if (v) {
    return (
      <Formulaire key={v.id} titre="Vidéo" video={v}>
        <div className="flex gap-4">
          {v.prete ? <video src={v.url} poster={v.affiche} controls playsInline preload="none" aria-label="Votre vidéo" className={CADRE} /> : <span aria-hidden="true" className={CADRE} />}
          <div className="min-w-0">
            {!v.prete && <p role="status">{enRetard(v) ? 'La préparation prend plus de temps que prévu. Elle reprend toute seule chaque heure. Si rien ne change demain, prévenez Fallou.' : 'La vidéo se prépare. Elle se montrera toute seule, dans une minute ou deux.'}</p>}
            {v.prete && <p>{v.vues ? <><b>{v.vues}</b> {v.vues > 1 ? 'vues' : 'vue'} en 30 jours</> : 'Pas encore vue'}</p>}
            {v.prete && v.publiee && <Link to={`/video/${v.id}`} className={LIEN}>Voir dans la boutique</Link>}
          </div>
        </div>
      </Formulaire>
    );
  }
  if (!videos.data) return attente(<Attente requete={videos}>{() => null}</Attente>);
  return attente(videos.isFetching ? <p role="status" className="py-8 text-doux">Chargement…</p> : <Vide>Cette vidéo n’existe plus.</Vide>);
}

interface PropsFormulaire {
  titre: string;
  /** null : l'envoi n'est pas fini. La saisie marche déjà, pas l'enregistrement. */
  video: VideoAdmin | null;
  attente?: string;
  arretee?: boolean;
  children: ReactNode;
}

function Formulaire({ titre, video, attente: enAttente, arretee, children }: PropsFormulaire) {
  const retour = useRetour(PARENT);
  const annulation = useAnnulation();
  const produits = useQuery({ ...requetes.produits(), select: horsCorbeille });
  const [s, setS] = useState<Pick<Saisie, 'titre' | 'articles'>>(() => ({ titre: video?.titre ?? '', articles: video?.articles ?? [] }));
  const [erreurs, setErreurs] = useState<{ titre?: string; articles?: string }>({});
  useVoirErreur(erreurs);
  const changer = (m: Partial<typeof s>) => { setErreurs({}); setS((avant) => ({ ...avant, ...m })); };

  const garde = useAction(({ v, saisie }: { v: VideoAdmin; saisie: Saisie }) => admin.modifierVideo(v.id, saisie), {
    change: ['videos'],
    succes: (apres, { v }) => {
      retour();
      const texte = apres.publiee ? (v.publiee ? 'Vidéo à jour' : 'Vidéo publiée') : v.publiee ? 'Vidéo masquée' : 'Vidéo enregistrée';
      toast({
        texte, image: apres.prete ? apres.affiche || undefined : undefined,
        detail: !apres.publiee ? 'Vos clientes ne la voient pas' : apres.prete ? 'Vos clientes la voient déjà' : 'Elle se montrera dès qu’elle est prête',
        annuler: annulation(['videos'], () => admin.modifierVideo(v.id, saisieDe(v))),
      });
    },
    echec: (e) => { if (e instanceof ErreurAffichable) setErreurs(e.champs); montrerErreur(e); },
  });
  const suppression = useAction((v: VideoAdmin) => admin.supprimerVideo(v.id), {
    change: ['videos'],
    succes: (_, v) => { retour(); toast({ texte: 'Vidéo supprimée', detail: nomVideo(v, produits.data ?? []), annuler: annulation(['videos'], () => admin.restaurerVideo(v.id)) }); },
  });
  const enCours = garde.enCours || suppression.enCours;
  const envoyer = (publiee: boolean) => { if (video) garde.lancer({ v: video, saisie: { titre: s.titre.trim(), articles: s.articles, publiee } }); };

  const actions = !video ? <Bouton enCours={!arretee} disabled={arretee}>{enAttente}</Bouton>
    : video.publiee ? <><Bouton variante="contour" enCours={enCours} onClick={() => envoyer(false)}>Masquer</Bouton><Bouton enCours={enCours} onClick={() => envoyer(true)}>Enregistrer</Bouton></>
      : <><Bouton variante="contour" enCours={enCours} onClick={() => envoyer(false)}>Enregistrer</Bouton><Bouton enCours={enCours} onClick={() => envoyer(true)}>Publier</Bouton></>;
  return (
    <Page titre={titre} parent={PARENT} actions={actions}>
      {children}
      <div className="mt-6"><Champ label="Titre (facultatif)" aide="Court : « La robe rouge, portée ». Sans titre, on voit le nom de l’article." forme="carre" autoComplete="off" maxLength={60} value={s.titre} erreur={erreurs.titre} onChange={(e) => changer({ titre: e.target.value })} /></div>
      <Sous>Les articles de la vidéo</Sous>
      <p>{VIDEO_ARTICLES_MAX} au plus. Le prix et la promo suivent l’article. Sans article, la cliente vous écrit sur WhatsApp.</p>
      <MessageErreur>{erreurs.articles}</MessageErreur>
      <Attente requete={produits}>{(liste) => <ChoixArticles produits={liste} choisis={s.articles} changer={(articles) => changer({ articles })} />}</Attente>
      {video && <BoutonSupprimer enCours={enCours} onClick={() => suppression.lancer(video)}>Supprimer cette vidéo</BoutonSupprimer>}
    </Page>
  );
}

function ChoixArticles({ produits, choisis, changer }: { produits: ProduitAdmin[]; choisis: string[]; changer: (ids: string[]) => void }) {
  const [mots, setMots] = useState('');
  // Fixé à l'ouverture : une ligne touchée ne change pas de place.
  const [enTete] = useState(choisis);
  if (!produits.length) return <p className="mt-2">Ajoutez d’abord un produit.</p>;
  const plein = choisis.length >= VIDEO_ARTICLES_MAX;
  const ranges = [...produits.filter((p) => enTete.includes(p.id)), ...produits.filter((p) => !enTete.includes(p.id))];
  return (
    <div className="mt-3">
      {produits.length > 8 && <Recherche nom="Chercher un article" valeur={mots} changer={setMots} />}
      <p role="status" className="min-h-6 text-note text-doux">{plein ? `${VIDEO_ARTICLES_MAX} articles choisis. Pour en changer, retirez-en un.` : ''}</p>
      <ul className="tablette:grid tablette:grid-cols-2 tablette:gap-x-8">
        {chercher(ranges, mots, () => '').map((p) => {
          const choisi = choisis.includes(p.id);
          return (
            <li key={p.id}>
              <label className={classes('flex min-h-[60px] items-center gap-3.5 border-b border-noir/11 py-3 has-focus-visible:outline-3 has-focus-visible:outline-vif', plein && !choisi ? 'opacity-45' : 'cursor-pointer')}>
                <Vignette src={couverture(p)} />
                <span className="min-w-0 flex-1"><b className="block wrap-break-word">{p.nom}</b>{p.statut !== 'EN_LIGNE' && <span className="block text-note text-doux">Pas en ligne : la vidéo ne le montrera pas</span>}</span>
                <input type="checkbox" checked={choisi} disabled={plein && !choisi} onChange={() => changer(choisi ? choisis.filter((x) => x !== p.id) : [...choisis, p.id])} className="size-[26px] shrink-0 accent-vif outline-none" />
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
