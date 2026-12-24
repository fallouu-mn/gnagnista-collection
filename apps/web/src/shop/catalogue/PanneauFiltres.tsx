import { TRIS } from '@gnagnista/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Bouton, Champ, GroupePuces, Panneau, Puce } from '../../ui';
import { requeteFacettes } from './facettes';
import { type CleFiltre, type lireFiltres, NOM_TRI } from './filtres';

interface Props {
  ouvert: boolean;
  fermer: () => void;
  filtres: ReturnType<typeof lireFiltres>;
  changer: (cle: CleFiltre, valeur: string | null) => void;
  effacer: () => void;
  total: number | undefined;
}

const Partie = ({ titre, children }: { titre: string; children: ReactNode }) => <section className="grid gap-2.5"><h3 className="font-texte font-semibold">{titre}</h3>{children}</section>;

/** Chaque choix s'applique tout de suite : le bouton du bas dit combien d'articles restent. */
export function PanneauFiltres({ ouvert, fermer, filtres: f, changer, effacer, total }: Props) {
  const { data, isPending, isError, refetch } = useQuery({ ...requeteFacettes(useQueryClient()), enabled: ouvert });
  const bascule = (cle: CleFiltre, valeur: string, active: boolean) => changer(cle, active ? null : valeur);
  return (
    <Panneau
      ouvert={ouvert} fermer={fermer} titre="Filtrer et trier" forme="feuille"
      pied={(
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <Bouton variante="texte" onClick={effacer}>Tout effacer</Bouton>
          <Bouton onClick={fermer}>{total === undefined ? 'Voir les articles' : total === 0 ? 'Aucun article' : total === 1 ? 'Voir l’article' : `Voir les ${total} articles`}</Bouton>
        </div>
      )}
    >
      <div className="grid gap-7">
        <Partie titre="Trier par">
          <GroupePuces nom="Trier par">
            {TRIS.map((t) => { const active = (f.tri ?? 'promos') === t; return <Puce key={t} active={active} onClick={() => changer('tri', t === 'promos' ? null : t)}>{NOM_TRI[t]}</Puce>; })}
          </GroupePuces>
        </Partie>
        {isPending && <p role="status" className="text-doux">Chargement des tailles et des couleurs…</p>}
        {isError && <p role="alert">Les tailles et les couleurs ne se chargent pas. <button type="button" onClick={() => void refetch()} className="min-h-touche font-bold text-vif">Réessayer</button></p>}
        {!!data?.tailles.length && (
          <Partie titre="Taille">
            <GroupePuces nom="Taille">{data.tailles.map((t) => <Puce key={t} active={t === f.taille} onClick={() => bascule('taille', t, t === f.taille)}>{t}</Puce>)}</GroupePuces>
          </Partie>
        )}
        {!!data?.couleurs.length && (
          <Partie titre="Couleur">
            <GroupePuces nom="Couleur">
              {data.couleurs.map(({ nom, code }) => (
                <Puce key={nom} active={nom === f.couleur} onClick={() => bascule('couleur', nom, nom === f.couleur)} className="inline-flex items-center gap-2">
                  {code && <span aria-hidden="true" style={{ backgroundColor: code }} className="size-4 rounded-full ring-1 ring-noir/25" />}{nom}
                </Puce>
              ))}
            </GroupePuces>
          </Partie>
        )}
        <Partie titre="Prix en FCFA">
          {/* La clé vide les champs quand on touche « Tout effacer ». */}
          <div key={f.prixMin === undefined && f.prixMax === undefined ? 'vide' : 'rempli'} className="grid grid-cols-2 gap-3">
            <Montant label="De" valeur={f.prixMin} choisir={(v) => changer('prixMin', v)} />
            <Montant label="À" valeur={f.prixMax} choisir={(v) => changer('prixMax', v)} />
          </div>
        </Partie>
      </div>
    </Panneau>
  );
}

/** Appliqué quand on quitte le champ ou qu'on valide, pas à chaque chiffre. */
function Montant({ label, valeur, choisir }: { label: string; valeur: number | undefined; choisir: (v: string | null) => void }) {
  const [texte, setTexte] = useState(valeur?.toString() ?? '');
  const valider = () => { if (texte !== (valeur?.toString() ?? '')) choisir(texte || null); };
  return <Champ label={label} inputMode="numeric" autoComplete="off" value={texte} onChange={(e) => setTexte(e.target.value.replace(/\D/g, '').slice(0, 9))} onBlur={valider} onKeyDown={(e) => { if (e.key === 'Enter') valider(); }} />;
}
