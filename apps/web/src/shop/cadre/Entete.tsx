import { useSyncExternalStore } from 'react';
import { Link, NavLink } from 'react-router';
import { Icone } from '../../ui';
import { memoire } from '../outils';
import { BoutonPanier } from '../panier/BoutonPanier';
import { LIENS } from './liens';

const surStockage = (rappel: () => void) => { addEventListener('storage', rappel); return () => removeEventListener('storage', rappel); };
/** Posé par l'admin à la connexion. Sert seulement au point rose : aucun droit n'en dépend. */
const vendeuseConnectee = () => memoire.lire('gc-vendeuse') === '1';

export function Entete() {
  const connectee = useSyncExternalStore(surStockage, vendeuseConnectee);
  return (
    <header className="fixed inset-x-0 top-0 z-30 flex h-entete items-center justify-center gap-[clamp(16px,3vw,40px)] bg-blanc px-bord tablette:h-entete-ordi">
      <Link to="/" aria-label="Gnagnista Collection, accueil" className="grid min-h-touche w-[158px] flex-none items-center tablette:w-[170px]">
        <img src="/marque/mot.webp" alt="" width="925" height="167" className="h-auto w-full" />
      </Link>
      <nav aria-label="Pages" className="ml-auto hidden gap-7 tablette:flex">
        {LIENS.map(({ vers, nom }) => (
          <NavLink
            key={vers} to={vers} end={vers === '/'}
            className="relative grid min-h-touche items-center font-medium after:absolute after:inset-x-0 after:bottom-1.5 after:h-[3px] after:origin-left after:scale-x-0 after:bg-ruban after:transition-transform after:duration-350 after:ease-doux hover:after:scale-x-100 aria-[current=page]:after:scale-x-100"
          >
            {nom}
          </NavLink>
        ))}
      </nav>
      <BoutonPanier ou="entete" />
      <Link
        to="/admin" aria-label={connectee ? 'Espace vendeuse, vous êtes connectée' : 'Espace vendeuse, se connecter'} title="Espace vendeuse"
        className="absolute top-[5px] right-2 grid size-[46px] place-items-center rounded-full hover:bg-voile tablette:relative tablette:top-0 tablette:right-0 tablette:-ml-3.5"
      >
        <Icone nom="compte" />
        {connectee && <span data-testid="point-vendeuse" className="absolute top-[7px] right-[7px] size-[11px] rounded-full bg-vif ring-2 ring-blanc" />}
      </Link>
    </header>
  );
}
