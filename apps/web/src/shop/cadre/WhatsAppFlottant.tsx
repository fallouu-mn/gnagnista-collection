import { lienWhatsApp } from '@gnagnista/shared';
import { useLocation } from 'react-router';
import { classes, Icone } from '../../ui';
import { useDefilement, useReglages } from '../outils';
import { useDegage } from './useDegage';

/** Le pied de page a déjà son lien. */
const avantLePied = () => scrollY + innerHeight < document.documentElement.scrollHeight - 260;
const auMilieu = () => scrollY > innerHeight * 0.6 && avantLePied();

/** Sur l'accueil, il est là dès l'arrivée. Ailleurs, il attend le défilement. */
export function WhatsAppFlottant() {
  const visible = useDefilement(useLocation().pathname === '/' ? avantLePied : auMilieu);
  const whatsapp = useReglages()?.whatsapp;
  const forme = useDegage('droite', 156);
  return (
    <a
      href={whatsapp && lienWhatsApp(whatsapp)} data-flottant={forme} aria-label="WhatsApp"
      className={classes('fixed right-[22px] bottom-[22px] z-29 hidden h-14 items-center gap-2.5 rounded-full bg-vif pr-6 pl-[18px] font-semibold text-blanc transition-[transform,visibility] duration-500 ease-doux tablette:flex', !visible && 'invisible translate-y-[160%]')}
    >
      <Icone nom="message" taille={25} /><span>WhatsApp</span>
    </a>
  );
}
