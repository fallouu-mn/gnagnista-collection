import { lienWhatsApp } from '@gnagnista/shared';
import { classes, Icone } from '../../ui';
import { useDefilement, useReglages } from '../outils';

/** Après l'ouverture, et avant le pied de page, qui a déjà son lien. */
const auMilieu = () => scrollY > innerHeight * 0.6 && scrollY + innerHeight < document.documentElement.scrollHeight - 260;

export function WhatsAppFlottant() {
  const visible = useDefilement(auMilieu);
  const whatsapp = useReglages()?.whatsapp;
  return (
    <a
      href={whatsapp && lienWhatsApp(whatsapp)}
      className={classes('fixed right-[22px] bottom-[22px] z-29 hidden h-14 items-center gap-2.5 rounded-full bg-vif pr-6 pl-[18px] font-semibold text-blanc transition-[transform,visibility] duration-500 ease-doux tablette:flex', !visible && 'invisible translate-y-[160%]')}
    >
      <Icone nom="message" taille={25} />WhatsApp
    </a>
  );
}
