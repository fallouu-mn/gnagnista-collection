import { classes } from '../../ui';
import { IconeDouble } from '../composants/IconeDouble';
import { ouvrirPanier } from './store';

/** « entete » : icône seule, sur ordinateur. « barre » : avec son nom, sur téléphone. */
export function BoutonPanier({ ou, className }: { ou: 'entete' | 'barre'; className?: string }) {
  const icone = <IconeDouble avant="panier" apres="coche" change={false} />;
  return ou === 'entete'
    ? <button type="button" aria-label="Ouvrir le panier" onClick={ouvrirPanier} className={classes('relative hidden size-[46px] flex-none place-items-center rounded-full hover:bg-voile tablette:grid', className)}>{icone}</button>
    : <button type="button" onClick={ouvrirPanier} className={className}><span className="relative grid h-[25px] place-items-center">{icone}</span>Panier</button>;
}
