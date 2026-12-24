import { useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { classes } from '../../ui';
import { IconeDouble } from '../composants/IconeDouble';
import { pluriel } from '../composants/textes';
import { nombreArticles, ouvrirPanier, usePanier, useSac } from './store';

/** « entete » : icône seule, sur ordinateur. « barre » : avec son nom, sur téléphone. */
export function BoutonPanier({ ou, className }: { ou: 'entete' | 'barre'; className?: string }) {
  const nombre = usePanier((s) => nombreArticles(s.lignes));
  const coche = useSac((s) => s.coche);
  const suite = nombre > 0 ? `, ${pluriel(nombre, 'article')}` : '';
  const icone = <><IconeDouble avant="panier" apres="coche" change={coche} /><Nombre valeur={nombre} className={ou === 'entete' ? 'top-0.5 right-0' : '-top-1.5 -right-2.5'} /></>;
  return ou === 'entete'
    ? <button type="button" data-sac aria-label={`Ouvrir le panier${suite}`} onClick={ouvrirPanier} className={classes('relative hidden size-[46px] flex-none place-items-center rounded-full hover:bg-voile tablette:grid', className)}>{icone}</button>
    : <button type="button" aria-label={`Panier${suite}`} onClick={ouvrirPanier} className={className}><span data-sac className="relative grid h-[25px] place-items-center">{icone}</span>Panier</button>;
}

/** Le nombre saute quand il change. */
function Nombre({ valeur, className }: { valeur: number; className: string }) {
  const pastille = useRef<HTMLSpanElement>(null);
  const avant = useRef(valeur);
  const reduit = useReducedMotion();
  useEffect(() => {
    if (avant.current !== valeur && !reduit) pastille.current?.animate([{ transform: 'none' }, { transform: 'scale(1.5) translateY(-5px)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)' });
    avant.current = valeur;
  }, [valeur, reduit]);
  if (!valeur) return null;
  return <span ref={pastille} data-testid="nombre" className={classes('absolute h-5 min-w-5 rounded-[10px] bg-vif px-[5px] text-center text-[13px] leading-5 font-bold text-blanc', className)}>{valeur}</span>;
}
