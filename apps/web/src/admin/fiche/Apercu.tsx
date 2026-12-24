import { fcfa, pourcentage, prixActif } from '@gnagnista/shared';
import { Bouton, Panneau } from '../../ui';
import { entier } from '../outils';
import { type Fiche, gardees, type PhotoFiche, stockAffiche, type Stocks } from './modele';

/** L'article tel que la cliente le verra. Les prix passent par packages/shared, comme dans la boutique. */
export function Apercu({ ouvert, fermer, fiche: f, voir, stocks, categorie }: { ouvert: boolean; fermer: () => void; fiche: Fiche; voir: (p: PhotoFiche) => string; stocks: Stocks; categorie: string }) {
  const prix = { prix: entier(f.prix) ?? 0, prixPromo: entier(f.prixPromo) };
  const reduction = pourcentage(prix);
  return (
    <Panneau ouvert={ouvert} fermer={fermer} titre="Aperçu pour la cliente" titreCache forme="feuille" pied={<Bouton large variante="contour" onClick={fermer}>Revenir à la fiche</Bouton>}>
      <div tabIndex={0} role="group" aria-label="Photos" className="-mx-[26px] -mt-[26px] flex snap-x snap-mandatory overflow-x-auto bg-voile">
        {f.photos.map((p, i) => <img key={p.cle} src={voir(p)} alt={`Photo ${i + 1}`} className="aspect-3/4 max-h-[52svh] w-full shrink-0 snap-center object-cover object-top" />)}
      </div>
      <p className="mt-5 text-note text-doux">{categorie}</p>
      <p className="font-titre text-[32px] leading-tight wrap-break-word">{f.nom || 'Sans nom'}</p>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 text-xl">
        <b className={reduction ? 'text-vif' : ''}>{fcfa(prixActif(prix))}</b>
        {reduction > 0 && <><s className="text-doux">{fcfa(prix.prix)}</s><span className="rounded-full bg-vif px-2.5 text-note font-bold text-blanc">−{reduction} %</span></>}
      </p>
      {f.couleurs.filter((c) => gardees(c).length).map((c) => (
        <div key={c.cle} className="mt-4">
          {c.couleur && <p className="mb-2 font-semibold first-letter:uppercase">{c.couleur}</p>}
          <ul className="flex flex-wrap gap-2.5">
            {gardees(c).map((t) => {
              const reste = stockAffiche(t, stocks);
              return <li key={t.cle} className={`rounded-full border-[1.5px] px-[18px] py-2 font-medium ${reste ? 'border-noir' : 'border-inactif text-inactif-texte line-through'}`}>{t.taille}{!reste && <span className="sr-only"> épuisée</span>}</li>;
            })}
          </ul>
        </div>
      ))}
      {f.description && <p className="mt-5 whitespace-pre-line">{f.description}</p>}
      {f.matiere && <p className="mt-3"><b>Matière :</b> {f.matiere}</p>}
    </Panneau>
  );
}
