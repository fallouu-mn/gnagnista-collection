import type { Reglages } from '@gnagnista/shared';
import { minuscule } from '../apropos/textesApropos';
import { Bulle } from '../commande/Bulle';
import { Titre } from '../composants/Titre';
import { Noeud } from '../ruban/Ruban';
import { MESSAGE_EXEMPLE } from './exemple';

export function Etapes({ reglages }: { reglages: Reglages }) {
  const { retrait, apropos } = reglages;
  const livraison = apropos.delai ? `Chez vous ${minuscule(apropos.delai)}, partout ailleurs sur demande.` : 'Chez vous, partout dans le monde.';
  const etapes = [
    ['Remplissez votre panier', 'Taille, couleur, quantité : le total se calcule seul.'],
    retrait ? ['Livraison ou sur place', `${livraison} Ou venez chercher votre tenue à ${retrait.ville}.`] : ['Donnez votre quartier, ou votre ville', livraison],
    ['Payez, ou commandez sur WhatsApp', 'Wave, Orange Money, ou tout dans la discussion.'],
  ] as const;
  return (
    <section data-ruban="etapes" className="relative py-[clamp(72px,10vw,150px)]">
      {/* Sur une colonne, le ruban tourne dans l’espace entre la dernière étape et le message. */}
      <div className="page grid items-center gap-x-[clamp(32px,7vw,110px)] gap-y-[92px] min-[861px]:grid-cols-[1.1fr_1fr]">
        <div>
          <Titre lignes={['Choisissez,', 'écrivez-nous']} />
          <ol data-ruban="liste" className="mt-9">
            {etapes.map(([titre, texte], i) => (
              <li key={titre} className="grid grid-cols-[64px_1fr] py-[18px]">
                <span aria-hidden="true" className="font-titre text-[46px] leading-none text-vif">{i + 1}</span>
                <span><b className="block text-[19px]">{titre}</b>{texte}</span>
              </li>
            ))}
          </ol>
        </div>
        {/* Toujours là, même sans article : le ruban y finit en nœud. */}
        <figure data-ruban="fin" className="relative bg-tendre p-[clamp(24px,4vw,56px)]">
          <Bulle message={MESSAGE_EXEMPLE} />
          <Noeud />
          <figcaption className="mt-3 text-center text-note">Un exemple de message, prêt à envoyer.</figcaption>
        </figure>
      </div>
    </section>
  );
}
