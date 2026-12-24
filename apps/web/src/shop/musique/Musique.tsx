import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Bouton, classes, DOUX } from '../../ui';
import { useRideau } from '../cadre/etatRideau';
import { aProposer, couper, garderChoix, jouer, lireChoix, suivrePage, useMusique } from './lecteur';

const COIN = 'fixed left-3 bottom-[calc(78px+env(safe-area-inset-bottom)+var(--achat,0px))] tablette:left-[22px] tablette:bottom-[calc(22px+var(--achat,0px))]';
const NOTE = 'col-start-1 row-start-1 transition-[filter,opacity,transform] duration-250 ease-doux';
const CACHE = 'scale-60 opacity-0 blur-[5px]';

/** Une carte propose la musique, puis se range dans le bouton. Rien ne joue sans un toucher. */
export function Musique() {
  const joue = useMusique((s) => s.joue);
  const rideau = useRideau((s) => s.etat);
  const reduit = useReducedMotion() ?? false;
  const [vue, setVue] = useState<'attente' | 'carte' | 'bouton'>('attente');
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
    const plusTard = () => { garderChoix('tard'); setVue('bouton'); };
    const defile = () => { if (Math.abs(scrollY - depart) > 160) plusTard(); };
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) plusTard(); };
    addEventListener('scroll', defile, { passive: true });
    addEventListener('keydown', echap);
    return () => { removeEventListener('scroll', defile); removeEventListener('keydown', echap); };
  }, [vue]);

  const choisir = (choix: 'oui' | 'non' | 'tard') => {
    garderChoix(choix);
    if (choix === 'oui') jouer();
    setVue('bouton');
    bouton.current?.focus({ preventScroll: true });
  };
  return (
    <div data-musique>
      <button
        ref={bouton} type="button" aria-pressed={joue} aria-label="Musique"
        onClick={() => { garderChoix(joue ? 'non' : 'oui'); if (joue) couper(); else jouer(); if (vue === 'carte') setVue('bouton'); }}
        className={classes(COIN, 'z-29 flex h-[52px] items-center gap-2 rounded-full bg-blanc px-1.5 font-semibold shadow-[0_6px_24px_#3a001a2e] transition-[transform,visibility,bottom] duration-500 ease-doux tablette:h-14 tablette:pr-5 tablette:pl-2', vue === 'attente' && 'invisible translate-y-[180%]')}
      >
        <span className="grid size-10 place-items-center rounded-full bg-voile text-vif">
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={classes(NOTE, joue && CACHE)}><path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></svg>
          <span aria-hidden="true" className={classes(NOTE, 'flex h-5 items-center gap-[3px]', joue ? 'egaliseur' : CACHE)}><i /><i /><i /><i /></span>
        </span>
        <span aria-hidden="true" className="max-tablette:hidden">Musique</span>
      </button>
      <AnimatePresence>
        {vue === 'carte' && (
          <motion.div
            role="dialog" aria-label="Ambiance musicale"
            className={classes(COIN, 'z-31 w-[min(390px,calc(100vw-28px))] origin-[44px_calc(100%-28px)] rounded-[26px] bg-blanc p-5 shadow-[0_18px_60px_#3a001a47]')}
            initial={{ y: 40, scale: 0.9, opacity: 0 }} animate={{ y: [40, -6, 0], scale: [0.9, 1.015, 1], opacity: 1 }} transition={{ duration: 0.48, times: [0, 0.7, 1], ease: DOUX }}
            exit={{ scale: 0.12, opacity: 0, transition: { duration: 0.32, ease: [0.5, 0, 0.8, 0.4] } }}
          >
            <p className="font-titre text-[28px] leading-[1.1]">Un peu de musique ?</p>
            <p className="mt-1.5 mb-3.5">Une ambiance douce pendant que vous choisissez votre tenue.</p>
            <div className="flex items-center gap-3">
              <Bouton onClick={() => choisir('oui')} className="flex-1 px-3 whitespace-nowrap">Écouter</Bouton>
              <Bouton variante="contour" onClick={() => choisir('tard')} className="flex-1 px-3 whitespace-nowrap">Plus tard</Bouton>
              <Bouton variante="texte" onClick={() => choisir('non')} className="flex-none whitespace-nowrap">Non merci</Bouton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
