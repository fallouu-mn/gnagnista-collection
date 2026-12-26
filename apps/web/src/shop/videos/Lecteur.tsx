import { lienWhatsApp, messageVideo, type ProduitCarte, reductionVideo, type VideoBoutique } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { type KeyboardEvent, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { boutique } from '../../donnees/boutique';
import { requetes } from '../../donnees/requetes';
import { Bouton, BoutonExterne, classes, Icone, type NomIcone, useReduit } from '../../ui';
import { empiler } from '../../ui/pile';
import { useVue } from '../commande/store';
import { partager } from '../composants/partager';
import { estFini, FinPromo, Prix, reduction, SOLD_OUT } from '../composants/Prix';
import { ceder, reprendre } from '../musique/lecteur';
import { useReglages } from '../outils';
import { useTiroir } from '../panier/store';
import { messageRetour } from '../produit/choix';
import { noter, useSuivi } from '../visites/visites';
import { Commander } from './Commander';
import { PARAMETRE, useLecteur } from './etat';
import { lienVideo, nomVideo } from './Vignettes';

const ROND = 'grid size-[46px] flex-none place-items-center rounded-full bg-noir/45 text-blanc';
const useCachee = () => useSyncExternalStore((f) => { document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, () => document.hidden);

/** Une vidéo comptée une fois par visite de la page, quand elle joue vraiment. */
const comptees = new Set<string>();
function compter(id: string): void {
  if (comptees.has(id) || useSuivi.getState().refuse) return;
  comptees.add(id);
  boutique.vueVideo(id);
}

function avec(adresse: URLSearchParams, id: string | null): URLSearchParams {
  const suite = new URLSearchParams(adresse);
  if (id) suite.set(PARAMETRE, id); else suite.delete(PARAMETRE);
  return suite;
}

/** Les vidéos en plein écran, l'une sous l'autre. `?video=` dit laquelle : le bouton Retour ferme, et l'adresse suit. */
export function Lecteur() {
  const [adresse, setAdresse] = useSearchParams();
  const { pathname, state } = useLocation();
  const aller = useNavigate();
  const id = adresse.get(PARAMETRE)!;
  const { data, error, isFetching, refetch } = useQuery(requetes.videos());
  /** La liste ne bouge plus après l'ouverture : une promo qui finit ne retire pas la vidéo regardée. */
  const [ordre, setOrdre] = useState<string[]>();
  if (data && !ordre) {
    const promos = pathname === '/promos' ? data.videos.filter((v) => reductionVideo(v.articles) > 0) : [];
    setOrdre((promos.some((v) => v.id === id) ? promos : data.videos).map((v) => v.id));
  }
  const videos = ordre?.flatMap((x) => data?.videos.find((v) => v.id === x) ?? []) ?? [];

  const cadre = useRef<HTMLDivElement>(null);
  const montrer = (suivante: string) => setAdresse(avec(adresse, suivante), { replace: true, preventScrollReset: true, state });
  const fermer = () => {
    if ((state as { lecteur?: boolean } | null)?.lecteur) { void aller(-1); return; }
    setAdresse(avec(adresse, null), { replace: true, preventScrollReset: true });
  };
  const surFermer = useEffectEvent(fermer);
  useEffect(() => {
    const avant = document.activeElement;
    const depiler = empiler(cadre.current!, () => surFermer());
    cadre.current!.focus({ preventScroll: true });
    useLecteur.setState({ ouvert: true });
    return () => {
      depiler();
      useLecteur.setState({ ouvert: false });
      reprendre();
      if (avant instanceof HTMLElement && avant.isConnected) avant.focus({ preventScroll: true });
    };
  }, []);

  const index = videos.findIndex((v) => v.id === id);
  return createPortal(
    <div ref={cadre} role="dialog" aria-modal="true" aria-label="Nouveautés en vidéo" data-lecteur tabIndex={-1} className="apparait fixed inset-0 z-45 bg-noir text-blanc outline-none">
      {index >= 0 ? <Defile videos={videos} index={index} economie={data!.economie} montrer={montrer} /> : (
        <div className="grid h-full content-center justify-items-center gap-5 p-8 text-center">
          {data ? <>
            <p role="alert" className="font-titre text-moyen text-balance">Cette vidéo n’est plus en ligne.</p>
            {videos[0] && <Bouton onClick={() => montrer(videos[0]!.id)}>Voir les nouveautés</Bouton>}
          </> : error ? <>
            <p role="alert">{error.message}</p>
            <Bouton enCours={isFetching} onClick={() => void refetch()}>Réessayer</Bouton>
          </> : <p role="status">Chargement…</p>}
        </div>
      )}
      <button type="button" aria-label="Fermer la vidéo" onClick={fermer} className={classes(ROND, 'absolute top-[calc(12px+env(safe-area-inset-top))] left-3 z-5')}><Icone nom="fermer" /></button>
    </div>,
    document.body,
  );
}

type Lecture = 'charge' | 'joue' | 'refusee' | 'erreur';

function Defile({ videos, index, economie, montrer }: { videos: VideoBoutique[]; index: number; economie: boolean; montrer: (id: string) => void }) {
  const v = videos[index]!;
  const rail = useRef<HTMLDivElement>(null);
  const hauteur = useRef(0);
  const reduit = useReduit();

  // À l'ouverture, si l'écran tourne, ou si une vidéo part : la bonne reste sous les yeux.
  const caler = useEffectEvent(() => {
    const r = rail.current;
    // La vidéo vient de se fermer.
    if (!r) return;
    hauteur.current = r.clientHeight;
    if (Math.abs(r.scrollTop - index * r.clientHeight) > 1) r.scrollTo({ top: index * r.clientHeight, behavior: 'instant' });
  });
  const liste = videos.map((x) => x.id).join();
  useLayoutEffect(() => { caler(); }, [liste]);
  useEffect(() => {
    const taille = new ResizeObserver(() => { if (rail.current?.clientHeight !== hauteur.current) caler(); });
    taille.observe(rail.current!);
    return () => taille.disconnect();
  }, []);
  // Une autre vidéo demandée par l'adresse, pas par le doigt.
  useLayoutEffect(() => { if (Math.round(rail.current!.scrollTop / rail.current!.clientHeight) !== index) caler(); }, [index]);
  const defiler = () => {
    const r = rail.current;
    if (!r || r.clientHeight !== hauteur.current) return;
    const vue = videos[Math.round(r.scrollTop / r.clientHeight)];
    if (vue && vue.id !== v.id) montrer(vue.id);
  };
  const passer = (de: number) => rail.current!.scrollTo({ top: (index + de) * rail.current!.clientHeight, behavior: reduit ? 'instant' : 'smooth' });
  const touche = (e: KeyboardEvent) => {
    const de = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!de) return;
    e.preventDefault();
    if (videos[index + de]) passer(de);
  };

  const [achat, setAchat] = useState<ProduitCarte | null>(null);
  const [son, setSon] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const basculerSon = () => {
    // Dans le toucher lui-même : l'iPhone n'autorise le son que là.
    video.current!.muted = son;
    if (!son) ceder();
    setSon(!son);
  };

  return (
    <div onKeyDown={touche} className="relative mx-auto h-dvh w-full max-w-[calc(100dvh*9/16)]">
      {/* Un seul lecteur, qui se déplace : l'iPhone lui garde le droit au son d'une vidéo à l'autre. */}
      <div ref={rail} onScroll={defiler} className="sans-barre relative h-full snap-y snap-mandatory overflow-y-auto overscroll-contain">
        {videos.map((x, i) => (
          <section key={x.id} inert={i !== index} aria-label={nomVideo(x)} className="relative flex h-full snap-start snap-always flex-col justify-end overflow-clip">
            <img src={x.affiche} alt="" loading={Math.abs(i - index) < 2 ? 'eager' : 'lazy'} className={classes('absolute inset-0 size-full object-contain', x.largeur > x.hauteur ? 'object-center' : 'object-top')} />
            <Pied video={x} acheter={setAchat} />
          </section>
        ))}
        {!economie && <Film key="film" ref={video} video={v} rang={index} son={son} couperSon={() => setSon(false)} occupe={achat !== null} />}
      </div>
      <div className="absolute top-[calc(12px+env(safe-area-inset-top))] right-3 z-5 flex gap-2.5">
        {v.sonore && !economie && <button type="button" aria-label="Son" aria-pressed={son} onClick={basculerSon} className={ROND}><Icone nom={son ? 'son' : 'muet'} /></button>}
        <button type="button" aria-label="Partager la vidéo" onClick={() => void partager({ titre: nomVideo(v), texte: `${nomVideo(v)}, en vidéo chez Gnagnista Collection`, url: lienVideo(v.id) })} className={ROND}><Icone nom="partage" /></button>
      </div>
      {economie && <p role="status" className="absolute inset-x-6 top-1/3 z-4 mx-auto w-fit rounded-full bg-noir/70 px-5 py-2.5 text-center">Vidéo indisponible pour le moment</p>}
      {/* À la souris, on ne glisse pas. */}
      <div className="absolute top-1/2 left-full z-5 ml-5 hidden -translate-y-1/2 gap-3 ordi:grid">
        <Fleche icone="precedente" nom="Vidéo précédente" inactive={index === 0} faire={() => passer(-1)} />
        <Fleche icone="suivante" nom="Vidéo suivante" inactive={index === videos.length - 1} faire={() => passer(1)} />
      </div>
      <Commander produit={achat} fermer={() => setAchat(null)} />
    </div>
  );
}

const Fleche = ({ icone, nom, inactive, faire }: { icone: NomIcone; nom: string; inactive: boolean; faire: () => void }) => (
  <button type="button" aria-label={nom} disabled={inactive} onClick={faire} className="grid size-[52px] place-items-center rounded-full bg-blanc text-noir disabled:opacity-35"><Icone nom={icone} /></button>
);

interface PropsFilm { ref: React.RefObject<HTMLVideoElement | null>; video: VideoBoutique; rang: number; son: boolean; couperSon: () => void; occupe: boolean }

/** Refusée avec le son, elle joue sans : c'est mieux que pas du tout. En économie d'énergie, l'iPhone refuse même sans : il faut un toucher. */
async function demarrer(v: HTMLVideoElement): Promise<'lancee' | 'muette' | 'refusee'> {
  const jouer = () => v.play().then(() => true, (e: DOMException) => e.name !== 'NotAllowedError');
  if (await jouer()) return 'lancee';
  if (v.muted) return 'refusee';
  v.muted = true;
  return await jouer() ? 'muette' : 'refusee';
}

/** La vidéo se charge ici, et seulement ici. Son image reste dessous tant qu'elle ne joue pas. */
function Film({ ref, video: v, rang, son, couperSon, occupe }: PropsFilm) {
  const [essai, setEssai] = useState(0);
  const cle = `${v.id} ${v.url} ${essai}`;
  const [lecture, setLecture] = useState<{ cle: string; etat: Lecture; vue: boolean }>();
  const { etat, vue } = lecture?.cle === cle ? lecture : { etat: 'charge' as Lecture, vue: false };
  const dire = (suite: Lecture) => setLecture((l) => ({ cle, etat: suite, vue: suite === 'joue' || (l?.cle === cle && l.vue) }));
  const [pause, setPause] = useState<string>();
  const enPause = pause === v.id;
  const cachee = useCachee();
  const panier = useTiroir((s) => s.ouvert);
  const commande = useVue((s) => s.panneau);
  // Derrière le panier ou WhatsApp, elle attend.
  const arretee = enPause || occupe || panier || commande || cachee;

  const lancer = async () => {
    const issue = await demarrer(ref.current!);
    if (issue === 'muette') couperSon();
    if (issue === 'refusee') dire('refusee');
  };
  const surLancer = useEffectEvent(lancer);
  useEffect(() => { if (arretee) ref.current!.pause(); else void surLancer(); }, [ref, arretee, cle]);

  const toucher = () => { if (etat === 'refusee') void lancer(); else setPause(enPause ? undefined : v.id); };
  const reessayer = () => { setEssai(essai + 1); ref.current!.load(); };
  const immobile = enPause || etat === 'refusee';
  const place = { top: `${rang * 100}%` };
  return (
    <>
      <video
        ref={ref} src={v.url} muted={!son} loop playsInline preload="auto" disablePictureInPicture aria-hidden="true" tabIndex={-1} style={place}
        onPlaying={() => { dire('joue'); compter(v.id); }} onWaiting={() => dire('charge')} onError={() => dire('erreur')}
        className={classes('absolute left-0 z-1 h-full w-full object-contain', v.largeur > v.hauteur ? 'object-center' : 'object-top', !vue && 'opacity-0')}
      />
      <button type="button" aria-label={immobile ? 'Lire la vidéo' : 'Mettre la vidéo en pause'} onClick={toucher} style={place} className="absolute left-0 z-2 grid h-full w-full place-items-center outline-offset-[-6px]">
        {immobile && etat !== 'erreur' && <span className="grid size-[76px] place-items-center rounded-full bg-noir/45"><Icone nom="lecture" taille={40} /></span>}
        {etat === 'charge' && !arretee && <span className="tarde size-10 animate-spin rounded-full border-3 border-blanc border-t-transparent"><span className="sr-only">Chargement…</span></span>}
      </button>
      {etat === 'erreur' && (
        <div role="alert" style={place} className="absolute left-0 z-4 grid h-2/3 w-full content-center justify-items-center gap-4 p-8 text-center">
          <p className="rounded-full bg-noir/70 px-5 py-2.5">La vidéo ne se lance pas.</p>
          <Bouton variante="blanc" onClick={reessayer}>Réessayer</Bouton>
        </div>
      )}
    </>
  );
}

/** Le titre et les articles, sous le pouce. Le prix est toujours celui de l'article. */
function Pied({ video: v, acheter }: { video: VideoBoutique; acheter: (p: ProduitCarte) => void }) {
  const whatsapp = useReglages()?.whatsapp;
  const seul = v.articles.length === 1;
  return (
    <div className="pointer-events-none relative z-3 grid gap-2.5 bg-linear-to-t from-noir/75 to-noir/0 pt-14 pb-[calc(14px+env(safe-area-inset-bottom))] *:pointer-events-auto">
      {v.titre && <h2 className="px-3.5 font-texte text-lg font-bold text-balance [text-shadow:0_1px_8px_#000c]">{v.titre}</h2>}
      {v.articles.length > 0 ? (
        <ul aria-label="Articles de la vidéo" className="sans-barre flex snap-x snap-mandatory scroll-px-3.5 gap-2.5 overflow-x-auto px-3.5">
          {v.articles.map((p) => <li key={p.id} className={classes('flex-none snap-start', seul ? 'w-full' : 'w-[88%]')}><Article produit={p} acheter={() => acheter(p)} /></li>)}
        </ul>
      ) : <BoutonExterne variante="blanc" href={whatsapp ? lienWhatsApp(whatsapp, messageVideo({ titre: v.titre, url: lienVideo(v.id) })) : '#'} className="mx-3.5">Demander sur WhatsApp</BoutonExterne>}
    </div>
  );
}

function Article({ produit: p, acheter }: { produit: ProduitCarte; acheter: () => void }) {
  const whatsapp = useReglages()?.whatsapp;
  const fini = estFini(p);
  return (
    // Le bouton passe dessous quand la place manque : un prix n'est jamais coupé.
    <div className="flex h-full flex-wrap items-center gap-2.5 bg-blanc p-2.5 text-noir">
      <Link to={`/produit/${p.slug}`} className="flex min-w-0 flex-[3_1_225px] items-center gap-3">
        <span className="relative block h-[84px] w-[63px] flex-none overflow-clip bg-voile">
          {p.photos[0] && <img src={p.photos[0].url} alt="" className={classes('size-full object-cover', fini && 'opacity-75 grayscale-85')} />}
          {!fini && p.pourcentage > 0 && <span className="absolute inset-x-0 bottom-0 bg-vif text-center text-[13px] font-bold text-blanc">{reduction(p.pourcentage)}</span>}
        </span>
        <span className="min-w-0">
          <b className="line-clamp-2 leading-snug font-semibold">{p.nom}</b>
          {fini ? <span lang="en" className="font-bold text-vif">{SOLD_OUT}</span> : <><Prix produit={p} className="text-base!" /><FinPromo produit={p} /></>}
        </span>
      </Link>
      {fini
        ? <BoutonExterne variante="noir" data-prevenir aria-label={`Me prévenir du retour : ${p.nom}`} onClick={() => noter('ME_PREVENIR', { produitId: p.id })} href={whatsapp ? lienWhatsApp(whatsapp, messageRetour(p)) : '#'} className="flex-[1_1_130px] px-4!">Me prévenir</BoutonExterne>
        : <Bouton aria-label={`Commander ${p.nom}`} onClick={acheter} className="flex-[1_1_130px] px-4!">Commander</Bouton>}
    </div>
  );
}
