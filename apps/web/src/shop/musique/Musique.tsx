import { useEffect, useRef, useState } from 'react';
import { Bouton, classes, useReduit } from '../../ui';
import { useRideau } from '../cadre/etatRideau';
import { useDegage } from '../cadre/useDegage';
import { aProposer, couper, garderChoix, jouer, lireChoix, suivrePage, useMusique } from './lecteur';

/** Au téléphone, en haut à gauche, dans l'en-tête : il n'y cache rien. Dès la tablette, dans le coin du bas. */
const COIN = 'fixed tablette:left-[22px] tablette:bottom-[calc(22px+var(--achat,0px))]';
const NOTE = 'col-start-1 row-start-1 transition-[filter,opacity,transform] duration-250 ease-doux';
const CACHE = 'scale-60 opacity-0 blur-[5px]';

/** Une carte propose la musique, puis se range dans le bouton. Rien ne joue sans un toucher. */
export function Musique() {
  const { joue, voulue } = useMusique();
  // Demandée, mais pas encore là : la note bat, elle ne danse pas.
  const charge = voulue && !joue;
  const rideau = useRideau((s) => s.etat);
  const reduit = useReduit();
  const forme = useDegage('gauche', 140);
  const [vue, setVue] = useState<'attente' | 'carte' | 'sortie' | 'bouton'>('attente');
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(suivrePage, []);

  useEffect(() => {
    if (rideau !== 'fini') return;
    const minuterie = setTimeout(() => {
      // Un panneau est déjà ouvert : on ne dérange pas.
      const occupee = document.getElementById('racine')?.inert ?? false;
      setVue(aProposer(lireChoix(), Date.now()) && !occupee ? 'carte' : 'bouton');
    }, reduit ? 400 : 500);
    return () => clearTimeout(minuterie);
  }, [rideau, reduit]);

  useEffect(() => {
    if (vue !== 'carte') return;
    const depart = scrollY;
    const plusTard = () => { garderChoix('tard'); setVue(reduit ? 'bouton' : 'sortie'); };
    const defile = () => { if (Math.abs(scrollY - depart) > 160) plusTard(); };
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) plusTard(); };
    addEventListener('scroll', defile, { passive: true });
    addEventListener('keydown', echap);
    return () => { removeEventListener('scroll', defile); removeEventListener('keydown', echap); };
  }, [vue, reduit]);

  // La carte rentre dans son bouton, puis disparaît.
  const ranger = () => setVue(reduit ? 'bouton' : 'sortie');
  const choisir = (choix: 'oui' | 'non' | 'tard') => {
    garderChoix(choix);
    if (choix === 'oui') jouer();
    ranger();
    bouton.current?.focus({ preventScroll: true });
  };
  return (
    <div data-musique>
      <button
        ref={bouton} type="button" data-flottant={forme} aria-pressed={joue} aria-busy={charge} aria-label="Musique"
        onClick={() => { garderChoix(voulue ? 'non' : 'oui'); if (voulue) couper(); else jouer(); if (vue === 'carte') ranger(); }}
        className={classes(COIN, 'top-[5px] left-2 z-31 flex size-[46px] items-center justify-center gap-2 rounded-full bg-blanc font-semibold transition-[transform,visibility,bottom] duration-500 ease-doux tablette:top-auto tablette:z-29 tablette:h-14 tablette:w-auto tablette:pr-5 tablette:pl-2 tablette:shadow-[0_6px_24px_#3a001a2e]', vue === 'attente' && 'invisible -translate-y-[180%] tablette:translate-y-[180%]')}
      >
        <span className="grid size-10 place-items-center rounded-full bg-voile text-vif">
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={classes(NOTE, joue && CACHE, charge && 'note-charge')}><path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></svg>
          <span aria-hidden="true" className={classes(NOTE, 'flex h-5 items-center gap-[3px]', joue ? 'egaliseur' : CACHE)}><i /><i /><i /><i /></span>
        </span>
        <span aria-hidden="true" className="max-tablette:hidden">Musique</span>
      </button>
      {(vue === 'carte' || vue === 'sortie') && (
        <div
          role="dialog" aria-label="Ambiance musicale" inert={vue === 'sortie'} onAnimationEnd={() => { if (vue === 'sortie') setVue('bouton'); }}
          className={classes(COIN, 'top-16 left-3.5 z-31 w-[min(390px,calc(100vw-28px))] origin-[17px_-36px] rounded-[26px] bg-blanc p-5 shadow-[0_18px_60px_#3a001a47] tablette:top-auto tablette:origin-[44px_calc(100%-28px)]', vue === 'carte' ? 'carte-vient' : 'carte-part')}
        >
          <p className="font-titre text-[28px] leading-[1.1]">Un peu de musique ?</p>
          <p className="mt-1.5 mb-3.5">Une ambiance douce pendant que vous choisissez votre tenue.</p>
          <div className="flex items-center gap-3">
            <Bouton onClick={() => choisir('oui')} className="flex-1 px-3! whitespace-nowrap">Écouter</Bouton>
            <Bouton variante="contour" onClick={() => choisir('tard')} className="flex-1 px-3! whitespace-nowrap">Plus tard</Bouton>
            <Bouton variante="texte" onClick={() => choisir('non')} className="flex-none whitespace-nowrap">Non merci</Bouton>
          </div>
        </div>
      )}
    </div>
  );
}
