import { useEffect, useRef } from 'react';
import { Bouton } from '../../ui';
import { DessinMerci } from '../dessins/Dessins';
import { useReglages } from '../outils';
import { Pas } from './Pas';
import { type CommandeEnvoyee, useVendeuse } from './store';

/** Seulement quand la cliente a dit que son message est parti. Le ruban se noue, la couronne se pose, puis viennent la référence et la suite. */
export function Merci({ commande: c, fermer }: { commande: CommandeEnvoyee; fermer: () => void }) {
  const vendeuse = useVendeuse();
  const ville = useReglages()?.retrait?.ville;
  const boite = useRef<HTMLDivElement>(null);
  // Le bouton touché a disparu : le clavier et la lecture d'écran continuent ici.
  useEffect(() => { boite.current!.focus({ preventScroll: true }); }, []);
  return (
    <div ref={boite} role="group" aria-label={titreMerci(c)} aria-describedby="merci-reference" tabIndex={-1} className="outline-none">
      <DessinMerci className="mx-auto h-[132px]" />
      <div className="suit">
        <p aria-hidden="true" className="mt-3 text-center font-titre text-panneau text-balance wrap-anywhere">{titreMerci(c)}</p>
        <p id="merci-reference" className="mt-2 text-center">Commande <b>{c.reference}</b></p>
        <ol aria-label="La suite" className="mt-6">
          <Pas numero={1} titre={`${vendeuse} vous répond`}>{c.moyen ? 'Sur WhatsApp, après avoir vérifié votre paiement.' : 'Sur WhatsApp, pour confirmer votre commande.'}</Pas>
          <Pas numero={2} titre="Elle prépare votre commande" />
          {c.mode === 'RETRAIT'
            ? <Pas numero={3} titre="Vous venez la chercher" dernier>{ville && `Sur place, à ${ville}.`}</Pas>
            : <Pas numero={3} titre="Le livreur vous appelle" dernier />}
        </ol>
        <Bouton large onClick={fermer}>Continuer</Bouton>
      </div>
    </div>
  );
}

export const titreMerci = (c: CommandeEnvoyee) => (c.prenom ? `Merci ${c.prenom} !` : 'Merci !');
