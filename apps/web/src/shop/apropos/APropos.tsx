import { lienWhatsApp, type Reglages } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import type { CSSProperties } from 'react';
import { requetes } from '../../donnees/requetes';
import { BoutonExterne, Chargement, EcranErreur } from '../../ui';
import { entree } from '../composants/entree';
import { Titre } from '../composants/Titre';
import { Faits } from './Faits';
import { Portrait } from './Portrait';
import { faitsParcours, faitsPratiques, minuscule, phrases } from './textesApropos';

/** La seule photo qui a sa silhouette découpée. Une autre photo s'affiche dans l'arche. */
const PHOTO_COUVERTURE = '/photos/gnagna-portrait.jpg';

export function APropos() {
  const { data, error, refetch } = useQuery(requetes.reglages());
  return (
    <>
      <title>À propos | Gnagnista Collection</title>
      {data ? <Page reglages={data} /> : error ? <EcranErreur message={error.message} reessayer={() => void refetch()} /> : <Chargement />}
    </>
  );
}

function Page({ reglages }: { reglages: Reglages }) {
  const a = reglages.apropos;
  const { premiere, suite } = phrases(a.histoire);
  const prenom = a.nom.split(' ')[0];
  const parcours = faitsParcours(reglages);
  return (
    <>
      {a.photo === PHOTO_COUVERTURE ? <Couverture nom={a.nom} titre={a.titre} /> : (
        <section className="page grid items-center gap-[clamp(28px,6vw,90px)] overflow-x-clip pt-[clamp(34px,5vw,70px)] min-[861px]:grid-cols-2">
          <div><Titre niveau="h1" lignes={a.nom.split(' ')} className="text-[clamp(46px,7vw,100px)]" />{a.titre && <p className="mt-4 text-xl">{a.titre}</p>}</div>
          <Portrait apropos={a} />
        </section>
      )}
      {(premiere || a.nom) && (
        <section className="page grid gap-[clamp(24px,6vw,90px)] py-[clamp(64px,9vw,130px)] tablette:grid-cols-[1.1fr_1fr]">
          {premiere && <Titre lignes={[premiere]} className="text-[clamp(46px,7.4vw,104px)] leading-[1.05] text-balance" />}
          <div>
            {suite.map((p) => <p key={p} className="mb-[18px] max-w-[52ch] text-[19px] leading-[1.65]">{p}</p>)}
            <BoutonExterne href={lienWhatsApp(reglages.whatsapp)} className="mt-3.5">Écrire à {prenom}</BoutonExterne>
          </div>
        </section>
      )}
      {a.titre && <Elue titre={a.titre} suite={a.activite && `${prenom} est aussi ${minuscule(a.activite)}.`} />}
      <section className="page grid gap-[clamp(40px,7vw,110px)] py-[clamp(72px,9vw,130px)] min-[861px]:grid-cols-2">
        {parcours.length > 0 && <div><Titre lignes={['Son parcours']} className={SOUS_TITRE} /><Faits faits={parcours} /></div>}
        <div><Titre lignes={['Bon à savoir']} className={SOUS_TITRE} /><Faits faits={faitsPratiques(reglages)} /></div>
      </section>
    </>
  );
}
const SOUS_TITRE = 'text-[clamp(34px,4.4vw,56px)]';

/** Comme un magazine : la photo, son nom par-dessus, puis sa silhouette devant le nom. */
function Couverture({ nom, titre }: { nom: string; titre: string }) {
  const mots = nom.split(' ');
  // Un nom plus long que le sien rétrécit au lieu de sortir de l'écran.
  const tailles = { '--ligne': 12 / Math.max(12, nom.length), '--mot': 6 / Math.max(6, ...mots.map((m) => m.length)) } as CSSProperties;
  return (
    <section ref={entree} className="couverture" style={tailles}>
      <div className="couverture-photo">
        <img src="/photos/gnagna.jpg" alt={`${nom}, assise en studio, haut ivoire et jean clair`} fetchPriority="high" className="couverture-fond" />
        <h1 aria-label={nom}>{mots.map((m, i) => <span key={i} aria-hidden="true"><i>{m}</i></span>)}</h1>
        <img src="/photos/gnagna-silhouette.webp" alt="" className="couverture-devant" />
      </div>
      <p className="couverture-legende">{titre && <b>{titre}</b>}Mannequin et créatrice de Gnagnista Collection</p>
    </section>
  );
}

/** Place, taille et départ de chaque étoile, toujours loin du texte. */
const ETOILES = [[8, 22, 34, 0], [17, 66, 20, 0.9], [29, 14, 18, 1.6], [84, 18, 30, 0.5], [91, 58, 20, 1.3], [80, 90, 26, 2]] as const;

function Elue({ titre, suite }: { titre: string; suite: string }) {
  // L'année passe seule sur la dernière ligne.
  const lignes = titre.split(/ (?=\d{4}$)/);
  return (
    <section ref={entree} className="elue relative overflow-clip bg-noir py-[clamp(64px,9vw,130px)] text-center text-blanc">
      {ETOILES.map(([x, y, taille, delai]) => (
        <svg key={x} viewBox="-10 -10 20 20" aria-hidden="true" className="etoile absolute fill-ruban" style={{ left: `${x}%`, top: `${y}%`, width: taille, animationDelay: `${delai}s` }}><path d="M0-10C1-2 2-1 10 0 2 1 1 2 0 10-1 2-2 1-10 0-2-1-1-2 0-10z" /></svg>
      ))}
      <div className="page relative">
        <img src="/marque/couronne.webp" alt="" loading="lazy" className="couronne-miss mx-auto mb-[26px] w-[clamp(150px,20vw,260px)]" />
        <Titre lignes={['Élue', ...lignes]} className="text-[clamp(50px,10.5vw,150px)] leading-[.98]" />
        <p className="mx-auto mt-[26px] max-w-[48ch] text-lg">Une haute distinction, qui récompense l’allure. {suite}</p>
      </div>
    </section>
  );
}
