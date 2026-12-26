import { type AccueilAdmin, AccueilSchema, type CategorieAdmin, type ProduitAdmin, type ReglagesAdmin } from '@gnagnista/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { admin } from '../../donnees/admin';
import { Bouton, BoutonIcone, Champ, toast } from '../../ui';
import { Attente } from '../composants/Attente';
import { IconeAdmin } from '../composants/IconeAdmin';
import { MessageErreur } from '../composants/MessageErreur';
import { LIEN, Page, Sous } from '../composants/Page';
import { useVoirErreur } from '../composants/useVoirErreur';
import { requetes, useAction, useAnnulation } from '../donnees';
import { SectionADeux } from './SectionADeux';
import { useDuos } from './useDuos';
import { type EnvoiVideo, useVideos, type VideoSaisie, VIDEOS_MAX } from './useVideos';

const PHRASES_MAX = 4;

export function PageAccueil() {
  const reglages = useQuery(requetes.reglages());
  const [version, setVersion] = useState(0);
  return reglages.data
    ? <Formulaire key={version} r={reglages.data} remettre={() => setVersion((v) => v + 1)} />
    : <Page titre="Accueil du site" parent="/admin/reglages"><Attente requete={reglages}>{() => null}</Attente></Page>;
}

function Formulaire({ r, remettre }: { r: ReglagesAdmin; remettre: () => void }) {
  const cache = useQueryClient();
  const annulation = useAnnulation();
  const v = useVideos(r.accueil.videos);
  const [phrases, setPhrases] = useState(r.accueil.phrases.length ? r.accueil.phrases : ['']);
  const d = useDuos(r.accueil.aDeux);
  const [erreur, setErreur] = useState<string>();
  const [erreursDuos, setErreursDuos] = useState<Record<string, string>>({});
  useVoirErreur(erreur ?? erreursDuos);
  const { data: categories = [] } = useQuery(requetes.categories());
  const { data: produits } = useQuery(requetes.produits());

  const envoyer = async (accueil: AccueilAdmin) => { cache.setQueryData(requetes.reglages().queryKey, await admin.modifierReglages({ accueil })); };
  const { lancer, enCours } = useAction(({ accueil }: { accueil: AccueilAdmin; avant: AccueilAdmin }) => envoyer(accueil), {
    change: ['reglages'],
    succes: (_, { avant }) => toast({ texte: 'L’accueil est à jour', detail: 'Vos clientes le voient déjà', annuler: annulation(['reglages'], async () => { await envoyer(avant); remettre(); }) }),
  });
  const enregistrer = () => {
    setErreur(undefined);
    setErreursDuos({});
    if (v.enErreur) return setErreur('Une vidéo n’est pas partie. Renvoyez-la ou retirez-la.');
    if (d.enErreur) return setErreur('La photo d’un duo n’est pas partie. Renvoyez-la ou retirez-la.');
    const aDeux = d.valeur();
    const lu = AccueilSchema.safeParse({
      videos: v.videos.map(({ id, affiche, lien }) => ({ id, affiche, lien })),
      phrases: phrases.map((p) => p.trim()).filter(Boolean),
      aDeux,
    });
    if (lu.success) return lancer({ accueil: { ...lu.data, aDeux: lu.data.aDeux ?? aDeux }, avant: r.accueil });
    // Chaque champ d'un duo dit ce qui lui manque : « duos.0.nom », ou « duos.0.produits » pour l'un des deux articles.
    const fautifs: Record<string, string> = {};
    for (const { path, message } of lu.error.issues) if (path[0] === 'aDeux') fautifs[path.slice(1, 4).join('.')] ??= message;
    if (Object.keys(fautifs).length) setErreursDuos(fautifs);
    else setErreur('Vérifiez les phrases et les vidéos, puis réessayez.');
  };

  return (
    <Page titre="Accueil du site" parent="/admin/reglages" actions={<Bouton enCours={enCours || v.enEnvoi || d.enEnvoi} onClick={enregistrer}>{v.enEnvoi ? 'Envoi de la vidéo…' : d.enEnvoi ? 'Envoi de la photo…' : 'Enregistrer'}</Bouton>}>
      <Sous>Les phrases</Sous>
      <p>Elles s’écrivent l’une après l’autre sur les vidéos.</p>
      <ul className="mt-3 grid gap-3">
        {phrases.map((p, i) => (
          <li key={i} className="grid grid-cols-[1fr_auto] items-end gap-1.5">
            <Champ label={`Phrase ${i + 1}`} forme="carre" autoComplete="off" maxLength={60} placeholder="Entrez, on vous habille" value={p} onChange={(e) => { setErreur(undefined); setPhrases(phrases.map((x, j) => (j === i ? e.target.value : x))); }} />
            <BoutonIcone icone="fermer" nom={`Retirer la phrase ${i + 1}`} onClick={() => { setPhrases(phrases.filter((_, j) => j !== i)); toast({ texte: 'Phrase retirée', annuler: () => setPhrases(phrases) }); }} className="mb-1" />
          </li>
        ))}
      </ul>
      {phrases.length < PHRASES_MAX && <button type="button" onClick={() => setPhrases([...phrases, ''])} className={`${LIEN} mt-2`}>Ajouter une phrase</button>}

      <Sous>Les vidéos</Sous>
      <p>Trois au plus, de 6 à 8 secondes, tenues en hauteur. Le son est coupé.</p>
      {!v.videos.length && <p className="mt-2 bg-voile p-3">Pour l’instant, l’accueil montre les trois vidéos livrées avec le site. Dès que vous en ajoutez une, seules les vôtres se voient.</p>}
      <ul className="mt-2 tablette:grid tablette:grid-cols-2 tablette:gap-x-8">
        {v.videos.map((x, i) => (
          <CarteVideo key={x.cle} v={x} rang={i + 1} envoi={v.envois[x.cle]} categories={categories} produits={produits ?? []} lier={(lien) => v.lier(x.cle, lien)} monter={i > 0 ? () => v.monter(i) : undefined} retirer={() => v.retirer(x.cle)} reessayer={() => { setErreur(undefined); v.reessayer(x.cle); }} />
        ))}
      </ul>
      {v.videos.length < VIDEOS_MAX && (
        <label className="mt-4 flex min-h-[72px] cursor-pointer items-center justify-center gap-3 border-2 border-dashed border-ruban bg-voile p-3 font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-vif">
          {v.ouvre ? 'Ouverture de la vidéo…' : <><span aria-hidden="true" className="font-titre text-[36px] leading-none font-normal text-vif">+</span>Ajouter une vidéo</>}
          <input type="file" accept="video/*" aria-label="Ajouter une vidéo" disabled={v.ouvre} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void v.ajouter(f); }} />
        </label>
      )}
      <SectionADeux d={d} produits={produits} erreurs={erreursDuos} touche={() => setErreursDuos({})} />
      <MessageErreur>{erreur}</MessageErreur>
    </Page>
  );
}

interface PropsCarte {
  v: VideoSaisie; rang: number; envoi: EnvoiVideo | undefined; categories: CategorieAdmin[]; produits: ProduitAdmin[];
  lier: (lien: string | null) => void; monter?: () => void; retirer: () => void; reessayer: () => void;
}

function CarteVideo({ v, rang, envoi, categories, produits, lier, monter, retirer, reessayer }: PropsCarte) {
  const id = useId();
  const part = envoi?.etat === 'envoi' ? Math.round(envoi.part * 100) : 0;
  const liens = [
    ...categories.map((c) => `/boutique?categorie=${c.slug}`), ...produits.filter((p) => p.statut === 'EN_LIGNE').map((p) => `/produit/${p.slug}`),
  ];
  return (
    <li aria-label={`Vidéo ${rang}`} className="flex gap-4 border-b border-noir/11 py-4">
      <div className="relative aspect-9/16 w-[92px] shrink-0 bg-voile">
        {v.image && <img src={v.image} alt={`Vidéo ${rang}`} className="size-full object-cover" />}
        {envoi?.etat === 'envoi' && (
          <span role="progressbar" aria-label={`Envoi de la vidéo ${rang}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={part} className="absolute inset-x-0 bottom-0 h-2 bg-blanc/80">
            <span className="block h-full origin-left bg-ruban transition-transform duration-200" style={{ transform: `scaleX(${part / 100})` }} />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        {envoi?.etat === 'erreur' && <p role="alert" className="font-medium text-erreur">Vidéo pas envoyée. <button type="button" onClick={reessayer} className={LIEN}>Réessayer</button></p>}
        <label htmlFor={id} className="font-semibold">Au toucher, elle mène à</label>
        <select id={id} value={v.lien ?? ''} onChange={(e) => lier(e.target.value || null)} className="mt-1.5 min-h-[52px] w-full rounded-champ border-[1.5px] border-noir bg-blanc px-3 text-base">
          <option value="">Nulle part</option>
          {v.lien && !liens.includes(v.lien) && <option value={v.lien}>Lien actuel : {v.lien}</option>}
          <optgroup label="Une catégorie">{categories.map((c) => <option key={c.id} value={`/boutique?categorie=${c.slug}`}>{c.nom}</option>)}</optgroup>
          <optgroup label="Un article en ligne">{produits.filter((p) => p.statut === 'EN_LIGNE').map((p) => <option key={p.id} value={`/produit/${p.slug}`}>{p.nom}</option>)}</optgroup>
        </select>
        <div className="mt-1.5 flex items-center justify-between">
          <button type="button" onClick={retirer} aria-label={`Retirer la vidéo ${rang}`} className={LIEN}>Retirer</button>
          {monter && <button type="button" aria-label={`Monter la vidéo ${rang}`} onClick={monter} className="grid size-[46px] place-items-center rounded-full hover:bg-voile"><IconeAdmin nom="monter" taille={24} /></button>}
        </div>
      </div>
    </li>
  );
}
