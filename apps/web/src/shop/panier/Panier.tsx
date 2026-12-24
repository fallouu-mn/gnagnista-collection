import { BoutonLien, Panneau } from '../../ui';
import { fermerPanier, useTiroir } from './store';

export function Panier() {
  const ouvert = useTiroir((s) => s.ouvert);
  return (
    <Panneau ouvert={ouvert} fermer={fermerPanier} titre="Votre panier">
      <p className="mb-[22px]">Il est vide pour l’instant.</p>
      <BoutonLien to="/boutique" onClick={fermerPanier}>Voir la collection</BoutonLien>
    </Panneau>
  );
}
