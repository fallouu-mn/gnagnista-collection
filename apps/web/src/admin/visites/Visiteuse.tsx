import type { VisiteuseDetail } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { BoutonLien } from '../../ui';
import { Attente } from '../composants/Attente';
import { LIEN, Page } from '../composants/Page';
import { requetes } from '../donnees';
import { heure, jourDe, quand } from '../outils';
import { phrase, venue } from './textes';

const PARENT = '/admin/visites';

/** Le journal d'une visiteuse, dans l'ordre. Elle reste un numéro : son prénom est seulement dans sa commande. */
export function Visiteuse() {
  const { id = '' } = useParams();
  const visiteuse = useQuery(requetes.visiteuse(id));
  const v = visiteuse.data;
  if (!v) return <Page titre="Visiteuse" parent={PARENT}><Attente requete={visiteuse}>{() => null}</Attente></Page>;
  const commande = v.evenements.findLast((e) => e.commande)?.commande;
  const jours = [...new Set(v.evenements.map((e) => jourDe(e.date)))];
  return (
    <Page titre={`Visiteuse ${v.numero}`} parent={PARENT} actions={commande && <BoutonLien to={`/admin/commandes/${commande.id}`} variante="noir">Voir la commande {commande.reference}</BoutonLien>}>
      <p className="mt-1.5 first-letter:uppercase">{venue(v)}</p>
      {v.panierSansCommande && <p className="mt-2 text-note text-doux">Elle a rempli un panier, sans commander.</p>}
      {jours.map((jour) => <Journee key={jour} evenements={v.evenements.filter((e) => jourDe(e.date) === jour)} premier={v.evenements[0]} />)}
    </Page>
  );
}

function Journee({ evenements, premier }: { evenements: VisiteuseDetail['evenements']; premier: VisiteuseDetail['evenements'][number] | undefined }) {
  return (
    <section className="mt-5">
      <h2 className="font-texte text-base font-bold">{quand(evenements[0]!.date).split(',')[0]}</h2>
      <ol>
        {evenements.map((e, i) => (
          <li key={i} className="flex min-h-12 items-center border-b border-noir/11 py-2">
            <span className="w-[74px] shrink-0 font-semibold tabular-nums">{heure(e.date)}</span>
            <span className="min-w-0 flex-1 wrap-break-word">{phrase(e, e === premier)}{e.commande && <>, commande <Link to={`/admin/commandes/${e.commande.id}`} className={LIEN}>{e.commande.reference}</Link></>}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
