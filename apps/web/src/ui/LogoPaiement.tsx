import { type Moyen, NOM_MOYEN } from '@gnagnista/shared';
import { classes } from './classes';

/** Les logos de Wave et d'Orange Money sont des marques : le fichier s'affiche tel quel, sans filtre ni recadrage. */
const LOGO: Record<Moyen, { src: string; coins: string }> = {
  WAVE: { src: '/paiement/pay-wave.webp', coins: 'rounded-full' },
  ORANGE_MONEY: { src: '/paiement/pay-om.webp', coins: 'rounded-[25%]' },
};

/** Le nom du moyen est toujours écrit à côté : l'image ne le répète pas. `nomme` sert là où il ne l'est pas. */
export function LogoPaiement({ moyen, className, nomme, differe }: { moyen: Moyen; className: string; nomme?: boolean; differe?: boolean }) {
  return <img src={LOGO[moyen].src} alt={nomme ? NOM_MOYEN[moyen] : ''} width="288" height="288" loading={differe ? 'lazy' : undefined} className={classes('flex-none object-contain', LOGO[moyen].coins, className)} />;
}
