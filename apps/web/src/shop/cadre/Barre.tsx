import { NavLink } from 'react-router';
import { lienWhatsApp } from '@gnagnista/shared';
import { Icone } from '../../ui';
import { useReglages } from '../outils';
import { BoutonPanier } from '../panier/BoutonPanier';
import { LIENS } from './liens';

const CASE = 'relative flex flex-col items-center justify-center gap-[3px] text-[13px] font-medium';

/** Sur téléphone seulement : les cinq gestes utiles, sous le pouce. */
export function Barre() {
  const whatsapp = useReglages()?.whatsapp;
  return (
    <nav aria-label="Navigation" className="fixed inset-x-0 bottom-0 z-30 grid h-[calc(var(--spacing-barre)+env(safe-area-inset-bottom))] grid-cols-5 bg-blanc pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_0_#0000001a] tablette:hidden">
      {LIENS.map(({ vers, nom, icone }) => icone && (
        <NavLink
          key={vers} to={vers} end={vers === '/'}
          className={`${CASE} before:absolute before:top-0 before:h-1 before:w-[34px] before:rounded-b before:bg-ruban before:opacity-0 aria-[current=page]:font-bold aria-[current=page]:text-vif aria-[current=page]:before:opacity-100`}
        >
          <Icone nom={icone} taille={25} />{nom}
        </NavLink>
      ))}
      <a href={whatsapp && lienWhatsApp(whatsapp)} className={CASE}><Icone nom="message" taille={25} />WhatsApp</a>
      <BoutonPanier ou="barre" className={CASE} />
    </nav>
  );
}
