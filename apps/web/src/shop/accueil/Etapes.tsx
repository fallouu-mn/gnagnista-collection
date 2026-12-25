import { messageCommande, type Reglages } from '@gnagnista/shared';
import { minuscule } from '../apropos/textesApropos';
import { Bulle } from '../commande/PanneauCommande';
import { Titre } from '../composants/Titre';
import { Noeud } from '../ruban/Ruban';
import { useNouveautes } from './Nouveautes';

export function Etapes({ reglages }: { reglages: Reglages }) {
  const produits = useNouveautes().data?.produits ?? [];
  const article = produits.find((p) => p.stockTotal > 0 && !p.pourcentage) ?? produits[0];
  const { retrait, apropos } = reglages;
  const livraison = apropos.delai ? `Chez vous ${minuscule(apropos.delai)}, partout ailleurs sur demande.` : 'Chez vous, partout dans le monde.';
  const etapes = [
    ['Remplissez votre panier', 'Taille, couleur, quantité : le total se calcule seul.'],
    retrait ? ['Livraison ou sur place', `${livraison} Ou venez chercher votre tenue à ${retrait.ville}.`] : ['Donnez votre quartier, ou votre ville', livraison],
    ['Payez, ou commandez sur WhatsApp', 'Wave, Orange Money, ou tout dans la discussion.'],
  ] as const;
  return (
    <section data-ruban="etapes" className="relative py-[clamp(72px,10vw,150px)]">
      <div className="page grid items-center gap-x-[clamp(32px,7vw,110px)] gap-y-10 min-[861px]:grid-cols-[1.1fr_1fr]">
        <div>
          <Titre lignes={['Choisissez,', 'écrivez-nous']} />
          <ol className="mt-9">
            {etapes.map(([titre, texte], i) => (
              <li key={titre} className="grid grid-cols-[64px_1fr] py-[18px]">
                <span aria-hidden="true" className="font-titre text-[46px] leading-none text-vif">{i + 1}</span>
                <span><b className="block text-[19px]">{titre}</b>{texte}</span>
              </li>
            ))}
          </ol>
        </div>
        {/* Le vrai message, avec un vrai article. Seules la cliente et la référence sont des exemples. */}
        {article && (
          <figure data-ruban="fin" className="relative bg-tendre p-[clamp(24px,4vw,56px)]">
            <Bulle message={messageCommande({
              reference: 'GNA-0042', prenom: 'Fatou', telephone: '+221771234567', livraison: { mode: 'LIVRAISON', quartier: 'Mermoz' },
              lignes: [{ nom: article.nom, taille: 'M', promo: article.pourcentage > 0, quantite: 1, prixUnitaire: article.prixActif, url: `${location.origin}/produit/${article.slug}` }],
            })} />
            <Noeud />
            <figcaption className="mt-3 text-center text-note">Un exemple de message, prêt à envoyer.</figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}
