import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { Link, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { classes, cleDefilement, Icone, type NomIcone } from '../../ui';
import '../admin.css';
import { useNouvellesAlertes } from '../alertes/useNouvellesAlertes';
import { aTraiter } from '../commandes/statuts';
import { Pastille } from '../composants/Page';
import { requetes } from '../donnees';
import { pluriel } from '../outils';

const ONGLETS: { vers: string; nom: string; icone: NomIcone }[] = [
  { vers: '/admin', nom: 'Accueil', icone: 'accueil' },
  { vers: '/admin/produits', nom: 'Produits', icone: 'cintre' },
  { vers: '/admin/commandes', nom: 'Commandes', icone: 'panier' },
  { vers: '/admin/plus', nom: 'Plus', icone: 'menu' },
];

/** Les écrans rangés dans Plus gardent cet onglet allumé. */
function ongletDe(chemin: string): string {
  if (chemin === '/admin' || chemin === '/admin/' || chemin === '/admin/alertes') return '/admin';
  return ONGLETS.slice(1).find((o) => chemin.startsWith(o.vers))?.vers ?? '/admin/plus';
}

const useEnLigne = () => useSyncExternalStore(
  (rappel) => {
    addEventListener('online', rappel);
    addEventListener('offline', rappel);
    return () => { removeEventListener('online', rappel); removeEventListener('offline', rappel); };
  },
  () => navigator.onLine,
);

export function Cadre() {
  useNouvellesAlertes();
  const enLigne = useEnLigne();
  const actif = ongletDe(useLocation().pathname);
  const { data: nombre = 0 } = useQuery({ ...requetes.commandes(), select: (l) => l.filter(aTraiter).length });
  return (
    <div id="admin" className="min-h-svh bg-blanc pb-[calc(68px+env(safe-area-inset-bottom))] tablette:pb-[calc(76px+env(safe-area-inset-bottom))]">
      <ScrollRestoration getKey={cleDefilement} />
      {!enLigne && <p role="status" className="bg-noir px-4 py-2 text-center text-note font-medium text-blanc">Pas de connexion. Votre saisie est gardée sur cet appareil.</p>}
      <Outlet />
      <nav aria-label="Espace vendeuse" className="fixed inset-x-0 bottom-0 z-30 grid h-[calc(68px+env(safe-area-inset-bottom))] grid-cols-[repeat(4,minmax(0,180px))] justify-center bg-blanc pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_0_#0000001a] tablette:h-[calc(76px+env(safe-area-inset-bottom))]">
        {ONGLETS.map(({ vers, nom, icone }) => {
          const n = vers === '/admin/commandes' ? nombre : 0;
          const allume = vers === actif;
          return (
            <Link key={vers} to={vers} aria-current={allume ? 'page' : undefined} aria-label={n ? `${nom}, ${pluriel(n, 'commande')} à traiter` : undefined} className={classes('relative flex flex-col items-center justify-center gap-[3px] text-[13px] no-underline tablette:text-[15px]', allume ? 'font-bold text-vif before:absolute before:top-0 before:h-1 before:w-[34px] before:rounded-b before:bg-ruban' : 'font-medium')}>
              <Icone nom={icone} taille={25} />
              {nom}
              <Pastille n={n} className="top-1.5 right-[calc(50%-26px)]" />
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
