import { fcfa, type LigneGuide, type PageProduits, type ProduitCarte, type ProduitDetail } from '@gnagnista/shared';
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { type MouseEvent, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { ErreurAffichable } from '../../donnees/transport';
import { BoutonLien, EcranErreur, Icone, toast } from '../../ui';
import { CarteProduit } from '../composants/CarteProduit';
import { estFini, Prix, reduction, SOLD_OUT } from '../composants/Prix';
import { Titre } from '../composants/Titre';
import { DessinPerdu, PageVide } from '../dessins/Dessins';
import { noter } from '../visites/visites';
import { Achat } from './Achat';
import { Galerie, retirerPhotoAvance } from './Galerie';

/** Ce que la grille sait déjà : la photo, le nom et le prix s'affichent sans attendre. */
function dejaVu(cache: QueryClient, slug: string): ProduitDetail | undefined {
  const cartes = cache.getQueriesData<PageProduits>({ queryKey: ['boutique', 'produits'] }).flatMap(([, page]) => page?.produits ?? []);
  const carte = cartes.find((p) => p.slug === slug);
  return carte && { ...carte, description: '', matiere: null, variantes: [], guideTailles: null, tenue: [], proches: [] };
}

export function Produit() {
  const { slug = '' } = useParams();
  const cache = useQueryClient();
  const { data: p, isPlaceholderData, error, refetch } = useQuery({ ...requetes.produit(slug), placeholderData: () => dejaVu(cache, slug) });
  // Une autre page n'en veut pas.
  useEffect(() => retirerPhotoAvance, []);
  // Retiré de la vente pendant qu'on le regarde : l'ancienne fiche est encore en mémoire, mais il ne s'achète plus.
  const retire = error instanceof ErreurAffichable && error.statut === 404;
  if (error && (!p || retire)) return <Absent erreur={error} reessayer={() => void refetch()} />;
  if (!p) return <Attente />;
  return <Fiche key={p.id} produit={p} complet={!isPlaceholderData} />;
}

function Fiche({ produit: p, complet }: { produit: ProduitDetail; complet: boolean }) {
  useEffect(() => noter('PRODUIT_VU', { produitId: p.id }), [p.id]);
  const fini = estFini(p);
  const enPromo = p.pourcentage > 0 && !fini;
  const proches = p.proches.filter((x) => !p.tenue.some((t) => t.id === x.id));
  return (
    <>
      <title>{`${p.nom} | Gnagnista Collection`}</title>
      <article data-fiche className="mx-auto grid max-w-site grid-cols-1 min-[861px]:grid-cols-2 min-[861px]:gap-[clamp(28px,4vw,64px)] min-[861px]:px-bord min-[861px]:pt-6">
        <div className="relative min-[861px]:sticky min-[861px]:top-[92px] min-[861px]:h-[calc(100svh-116px)] min-[861px]:max-h-[900px] min-[861px]:min-h-[480px]">
          <Galerie photos={p.photos} nom={p.nom} />
          <Retour />
        </div>
        <div data-entre className="flex flex-col gap-3.5 px-bord pt-4 tablette:gap-[18px] tablette:pt-6 min-[861px]:min-h-[calc(100svh-116px)] min-[861px]:px-0">
          <h1 className="text-[clamp(34px,4vw,52px)]">{p.nom}</h1>
          {fini && <span lang="en" className="self-start rounded-full bg-noir px-4 py-1.5 font-bold text-blanc">{SOLD_OUT}</span>}
          <div className="cote-musique flex flex-wrap items-center gap-x-4 gap-y-1">
            <Prix produit={p} />
            {enPromo && <span className="rounded-full bg-vif px-[11px] py-[3px] text-note font-bold text-blanc">{reduction(p.pourcentage)}</span>}
            {enPromo && p.promoFin && <span className="text-note text-doux">Jusqu’au {new Date(p.promoFin).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' })}</span>}
          </div>
          {!complet ? <AttenteDetails /> : (
            <Achat produit={p}>
              {p.description && <p className="whitespace-pre-line">{p.description}</p>}
              <Partager produit={p} />
              {p.matiere && <p><b className="font-semibold">Matière : </b>{p.matiere}</p>}
              {!!p.guideTailles?.length && <Guide lignes={p.guideTailles} />}
              {p.tenue.length > 0 && (
                <section>
                  <h2 className="font-texte text-base font-bold">Compléter la tenue</h2>
                  <Cartes produits={p.tenue} className="mt-2.5 grid-cols-2" />
                </section>
              )}
            </Achat>
          )}
        </div>
      </article>
      {proches.length > 0 && (
        <section className="page pt-[clamp(56px,7vw,110px)] pb-[clamp(56px,7vw,110px)]">
          <Titre lignes={['À voir aussi']} />
          <Cartes produits={proches} className="mt-8 grid-cols-2 min-[861px]:grid-cols-4" />
        </section>
      )}
    </>
  );
}

function Cartes({ produits, className }: { produits: ProduitCarte[]; className: string }) {
  return <ul className={`grid gap-x-2.5 gap-y-[26px] ${className}`}>{produits.map((p) => <li key={p.id}><CarteProduit produit={p} /></li>)}</ul>;
}

/** Revient d'où l'on vient. Sur un lien ouvert directement, mène à la boutique. */
function Retour() {
  const aller = useNavigate();
  const revenir = (e: MouseEvent) => {
    if (!(history.state as { idx?: number } | null)?.idx || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    void aller(-1);
  };
  return <Link to="/boutique" onClick={revenir} aria-label="Retour" className="absolute top-3.5 left-3.5 z-3 grid size-[46px] place-items-center rounded-full bg-blanc hover:bg-voile"><Icone nom="retour" /></Link>;
}

/** « 84-88 » se lit « 84–88 ». */
const tiret = (mesure: string) => mesure.replace(/(\d)\s*-\s*(?=\d)/g, '$1–');

function Guide({ lignes }: { lignes: LigneGuide[] }) {
  const exemple = import.meta.env.VITE_MOCK === '1';
  return (
    <details className="border-t border-noir/13 pt-3.5">
      <summary className="min-h-touche font-semibold">Guide des tailles{exemple && ' (exemple)'}</summary>
      <table className="mt-1 w-full border-collapse text-left">
        <thead><tr>{['Taille', 'Poitrine', 'Hanches'].map((t) => <th key={t} scope="col" className="border-b border-noir/7 py-[7px] font-normal">{t}</th>)}</tr></thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.taille} className="border-b border-noir/7">
              <th scope="row" className="py-[7px] font-normal">{l.taille}</th><td>{tiret(l.poitrine)} cm</td><td>{tiret(l.hanches)} cm</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Au doigt, le partage du téléphone. Sinon, ou s'il échoue, on copie le lien. */
function Partager({ produit: p }: { produit: ProduitDetail }) {
  const partager = async () => {
    const url = `${location.origin}/produit/${p.slug}`;
    const text = `${p.nom}, ${fcfa(p.prixActif)} chez Gnagnista Collection`;
    if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: p.nom, text, url }); return; } catch (e) {
        // Fermer le partage n'est pas une erreur.
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast({ texte: 'Lien copié', detail: 'Collez-le dans une discussion' });
    } catch { toast({ texte: 'Le lien n’a pas pu être copié', detail: 'Copiez l’adresse de la page', erreur: true }); }
  };
  return (
    <button type="button" onClick={() => void partager()} className="group inline-flex min-h-touche items-center gap-2 self-start font-semibold">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-[22px] transition-transform duration-250 ease-doux group-hover:-translate-y-[3px]"><path d="M12 15V3.500M7.500 8 12 3.500 16.500 8M5 13v6.500h14V13" /></svg>
      Partager
    </button>
  );
}

function Absent({ erreur, reessayer }: { erreur: Error; reessayer: () => void }) {
  useEffect(retirerPhotoAvance, []);
  if (!(erreur instanceof ErreurAffichable && erreur.statut === 404)) return <EcranErreur message={erreur.message} reessayer={reessayer} />;
  return (
    <section className="page grid min-h-[70svh] content-center justify-items-start gap-6">
      <title>Article retiré | Gnagnista Collection</title>
      <Titre niveau="h1" lignes={['Cet article', 'n’est plus là']} className="text-geant" />
      <PageVide dessin={<DessinPerdu className="h-[150px]" />} suite={<BoutonLien to="/boutique">Voir les autres articles</BoutonLien>}>Il a été vendu ou retiré de la boutique.</PageVide>
    </section>
  );
}

const AttenteDetails = () => (
  <div role="status" className="grid gap-4 pb-24">
    <span className="sr-only">Chargement de l’article…</span>
    <div className="h-4 w-full bg-voile" /><div className="h-4 w-2/3 bg-voile" /><div className="mt-3 h-[52px] w-3/5 rounded-xl bg-voile" />
  </div>
);

function Attente() {
  return (
    <div data-fiche className="mx-auto grid min-h-[200svh] max-w-site grid-cols-1 content-start min-[861px]:grid-cols-2 min-[861px]:gap-[clamp(28px,4vw,64px)] min-[861px]:px-bord min-[861px]:pt-6">
      <title>Gnagnista Collection</title>
      <div data-place-photo className="satin h-(--photo) bg-voile min-[861px]:h-[calc(100svh-116px)]" />
      <div className="grid content-start gap-5 px-bord pt-4 tablette:pt-6 min-[861px]:px-0"><div className="h-10 w-3/4 bg-voile" /><div className="h-6 w-1/3 bg-voile" /><AttenteDetails /></div>
    </div>
  );
}
