import { type FormEvent, useState } from 'react';
import { Bouton, BoutonLien, Champ, ChampTexte, Compteur, GroupePuces, Panneau, Puce, toast } from '.';

const FILTRES = ['Tout', 'Ensembles', 'Robes', 'Jupes'];

/** /ui, en développement seulement : tous les composants communs, essayés par e2e/composants.spec.ts. */
export function Vitrine() {
  const [panneau, setPanneau] = useState<'tiroir' | 'feuille' | null>(null);
  const [filtre, setFiltre] = useState('Tout');
  const [quantite, setQuantite] = useState(1);
  const [erreur, setErreur] = useState<string>();
  const envoyer = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const vide = !String(new FormData(e.currentTarget).get('prenom')).trim();
    setErreur(vide ? 'Écrivez votre prénom.' : undefined);
  };
  return (
    <main className="page grid gap-10 py-10">
      <title>Composants | Gnagnista Collection</title>
      <h1 className="text-geant">Composants</h1>
      <section className="flex flex-wrap items-center gap-3" aria-label="Boutons">
        <Bouton>Principal</Bouton><Bouton variante="noir">Noir</Bouton><Bouton variante="contour">Contour</Bouton><Bouton variante="texte">Tout voir</Bouton>
        <Bouton enCours>Envoi</Bouton><Bouton disabled>Inactif</Bouton><BoutonLien to="/boutique" variante="contour">Lien</BoutonLien>
      </section>
      <GroupePuces nom="Catégories">{FILTRES.map((f) => <Puce key={f} active={f === filtre} onClick={() => setFiltre(f)}>{f}</Puce>)}</GroupePuces>
      <Compteur nom="Robe Awa, taille M" valeur={quantite} min={1} max={3} onChange={setQuantite} />
      <form noValidate onSubmit={envoyer} className="grid max-w-md gap-4">
        <Champ label="Prénom" name="prenom" autoComplete="given-name" erreur={erreur} />
        <Champ label="Prix" forme="carre" inputMode="numeric" aide="En FCFA, sans espace." />
        <ChampTexte label="Description" />
        <Bouton type="submit">Continuer</Bouton>
      </form>
      <section className="flex flex-wrap gap-3" aria-label="Panneaux et toasts">
        <Bouton variante="noir" onClick={() => setPanneau('tiroir')}>Ouvrir le tiroir</Bouton>
        <Bouton variante="noir" onClick={() => setPanneau('feuille')}>Ouvrir la feuille</Bouton>
        <Bouton variante="contour" onClick={() => toast({ cle: 'ajout', texte: `Robe Awa, quantité : ${quantite}`, detail: 'Total : 15 000 FCFA', image: '/photos/awa1.jpg', action: { texte: 'Voir le panier', faire: () => setPanneau('tiroir') } })}>Toast d’ajout</Bouton>
        <Bouton variante="contour" onClick={() => toast({ texte: 'Pas de connexion. Votre panier est conservé.', erreur: true })}>Toast d’erreur</Bouton>
      </section>
      <Panneau ouvert={panneau === 'tiroir'} fermer={() => setPanneau(null)} titre="Votre panier" pied={<Bouton large>Commander sur WhatsApp</Bouton>}>
        <Bouton variante="texte" onClick={() => toast({ texte: 'Robe Awa retirée', annuler: () => setQuantite(3) })}>Retirer</Bouton>
      </Panneau>
      <Panneau ouvert={panneau === 'feuille'} fermer={() => setPanneau(null)} titre="Votre taille" forme="feuille" pied={<Bouton large>Ajouter au panier</Bouton>}>
        <p>Choisissez une taille.</p>
      </Panneau>
    </main>
  );
}
