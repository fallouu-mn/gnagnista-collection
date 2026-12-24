import type { CategorieAdmin } from '@gnagnista/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { admin } from '../../donnees/admin';
import { ErreurAffichable } from '../../donnees/transport';
import { Bouton, Champ, cite, toast } from '../../ui';
import { Attente } from '../composants/Attente';
import { IconeAdmin } from '../composants/IconeAdmin';
import { Ligne } from '../composants/Ligne';
import { LIEN, Page } from '../composants/Page';
import { montrerErreur, requetes, useAction, useAnnulation } from '../donnees';
import { pluriel } from '../outils';

const detail = (c: CategorieAdmin): string => {
  const articles = c.nombre ? pluriel(c.nombre, 'produit') : 'Vide';
  return c.visible ? (c.nombre ? articles : `Vide, affichée ${cite('Bientôt')}`) : `${articles}, masquée`;
};

export function Categories() {
  const categories = useQuery(requetes.categories());
  return (
    <Page titre="Catégories" parent="/admin/plus">
      <p>Une catégorie créée apparaît tout de suite dans la boutique.</p>
      <Creation />
      <Attente requete={categories}>{(liste) => <ListeCategories liste={liste} />}</Attente>
    </Page>
  );
}

function Creation() {
  const aller = useNavigate();
  const [nom, setNom] = useState('');
  const [erreur, setErreur] = useState<string>();
  const { lancer, enCours } = useAction((n: string) => admin.creerCategorie(n), {
    change: ['categories'],
    succes: (c) => {
      setNom('');
      toast({ texte: `Catégorie ${cite(c.nom)} créée`, detail: 'Elle est déjà visible dans la boutique', action: { texte: 'Compléter', faire: () => { void aller(`/admin/categories/${c.id}`); } } });
    },
    echec: (e) => (e instanceof ErreurAffichable && e.champs.nom ? setErreur(e.champs.nom) : montrerErreur(e)),
  });
  const creer = (e: FormEvent) => {
    e.preventDefault();
    if (nom.trim()) lancer(nom.trim());
    else setErreur('Écrivez le nom de la catégorie.');
  };
  return (
    <form noValidate onSubmit={creer} className="mt-5 mb-4 grid grid-cols-[1fr_auto] items-start gap-3">
      <Champ label="Nouvelle catégorie" forme="carre" autoComplete="off" maxLength={40} placeholder="T-shirts" value={nom} erreur={erreur} onChange={(e) => { setErreur(undefined); setNom(e.target.value); }} />
      <Bouton type="submit" enCours={enCours} className="mt-[31px]">Ajouter</Bouton>
    </form>
  );
}

function ListeCategories({ liste }: { liste: CategorieAdmin[] }) {
  const cache = useQueryClient();
  const annulation = useAnnulation();
  const { lancer } = useAction(({ ids }: { ids: string[]; avant: string[]; nom: string }) => admin.ordonnerCategories(ids), {
    change: ['categories'],
    succes: (_, { nom, avant }) => toast({ cle: 'ordre', texte: `${cite(nom)} monte d’une place`, annuler: annulation(['categories'], () => admin.ordonnerCategories(avant)) }),
  });
  const monter = (i: number) => {
    const avant = liste.map((c) => c.id);
    const ids = [...avant];
    ids.splice(i - 1, 0, ...ids.splice(i, 1));
    // La liste bouge sous le doigt ; en cas d'erreur, la relecture la remet.
    cache.setQueryData(requetes.categories().queryKey, ids.map((id) => liste.find((c) => c.id === id)!));
    lancer({ ids, avant, nom: liste[i]!.nom });
  };
  return liste.map((c, i) => (
    <Ligne
      key={c.id} {...(c.image && { image: c.image })} titre={c.nom} details={[detail(c)]}
      fin={<span className="flex shrink-0 items-center gap-2.5">
        {i > 0 && <button type="button" aria-label={`Monter ${c.nom}`} onClick={() => monter(i)} className="grid size-[46px] place-items-center rounded-full hover:bg-voile"><IconeAdmin nom="monter" taille={24} /></button>}
        <Link to={`/admin/categories/${c.id}`} aria-label={`Modifier ${c.nom}`} className={LIEN}>Modifier</Link>
      </span>}
    />
  ));
}
