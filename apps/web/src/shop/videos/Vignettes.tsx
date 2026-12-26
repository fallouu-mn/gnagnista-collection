import { articlePrincipal, lienWhatsApp, messageVideo, reductionVideo, type VideoBoutique, VIDEOS_ACCUEIL } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { Icone } from '../../ui';
import { reduction } from '../composants/Prix';
import { tirer } from '../composants/tirer';
import { Titre } from '../composants/Titre';
import { useReglages } from '../outils';
import { OUVERTE_ICI, PARAMETRE } from './etat';

export const nomVideo = (v: Pick<VideoBoutique, 'titre' | 'articles'>) => v.titre || v.articles[0]?.nom || 'Nouveauté';
export const lienVideo = (id: string) => `${location.origin}/video/${id}`;

/** L'accueil : les plus récentes. Sans vidéo, la section n'existe pas. */
export function NouveautesEnVideo() {
  const { data } = useQuery(requetes.videos());
  if (!data?.videos.length) return null;
  return (
    // Un fond plein : le ruban passe derrière.
    <section className="relative bg-tendre py-[clamp(56px,8vw,120px)]">
      <div className="page mb-8"><Titre lignes={['Nouveautés', 'en vidéo']} /></div>
      <Rangee nom="Nouveautés en vidéo" videos={data.videos.slice(0, VIDEOS_ACCUEIL)} economie={data.economie} />
    </section>
  );
}

/** Les vidéos dont un article est en promo, encore en stock. */
export function useVideosEnPromo() {
  const { data } = useQuery(requetes.videos());
  return { videos: data?.videos.filter((v) => reductionVideo(v.articles) > 0) ?? [], economie: data?.economie ?? false };
}

export function VideosEnPromo({ videos, economie }: ReturnType<typeof useVideosEnPromo>) {
  return (
    <section className="pb-[clamp(72px,9vw,120px)]">
      <div className="page mb-6"><Titre lignes={['En vidéo']} /></div>
      <Rangee nom="Promos en vidéo" videos={videos} economie={economie} />
    </section>
  );
}

function Rangee({ nom, videos, economie }: { nom: string; videos: VideoBoutique[]; economie: boolean }) {
  return (
    <ul ref={tirer} aria-label={nom} className="rail flex snap-x snap-mandatory gap-3 overflow-x-auto tablette:gap-5">
      {videos.map((v) => <li key={v.id} className="w-[min(43vw,250px)] flex-none snap-start"><Vignette video={v} economie={economie} /></li>)}
    </ul>
  );
}

function Vignette({ video: v, economie }: { video: VideoBoutique; economie: boolean }) {
  const [manque, setManque] = useState(false);
  const promo = reductionVideo(v.articles);
  const nom = nomVideo(v);
  return (
    <Vers video={v} economie={economie} nom={`${nom}${promo ? `, ${reduction(promo)}` : ''}`}>
      <span className="relative block aspect-9/16 overflow-clip bg-voile">
        {!manque && <img src={v.affiche} alt="" loading="lazy" draggable={false} width="480" height="854" onError={() => setManque(true)} className="size-full object-cover transition-transform duration-600 ease-doux group-hover:scale-104" />}
        {!economie && <span className="absolute inset-0 m-auto grid size-[52px] place-items-center rounded-full bg-blanc/90 text-vif"><Icone nom="lecture" taille={26} /></span>}
        {promo > 0 && <span className="absolute bottom-2.5 left-2.5 rounded-full bg-vif px-[11px] py-[3px] text-note font-bold text-blanc">{reduction(promo)}</span>}
      </span>
      <b className="mt-2.5 line-clamp-2 font-semibold">{nom}</b>
    </Vers>
  );
}

const CLASSE = 'group block';
/** Un toucher ouvre la vidéo. Quand l'offre des vidéos est presque finie, il ouvre l'article, ou WhatsApp. */
function Vers({ video: v, economie, nom, children }: { video: VideoBoutique; economie: boolean; nom: string; children: ReactNode }) {
  const { search } = useLocation();
  const whatsapp = useReglages()?.whatsapp;
  if (!economie) {
    const adresse = new URLSearchParams(search);
    adresse.set(PARAMETRE, v.id);
    return <Link to={{ search: `?${adresse}` }} state={OUVERTE_ICI} preventScrollReset aria-label={`Voir la vidéo : ${nom}`} className={CLASSE}>{children}</Link>;
  }
  const article = articlePrincipal(v.articles);
  if (article) return <Link to={`/produit/${article.slug}`} aria-label={`Voir ${article.nom}`} className={CLASSE}>{children}</Link>;
  return <a href={whatsapp ? lienWhatsApp(whatsapp, messageVideo({ titre: v.titre, url: lienVideo(v.id) })) : undefined} aria-label={`Demander sur WhatsApp : ${nom}`} className={CLASSE}>{children}</a>;
}
