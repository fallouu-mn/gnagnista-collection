import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { type ReactNode, useEffect, useEffectEvent, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { BoutonIcone } from './Bouton';
import { classes } from './classes';
import { DOUX, DUREE, FONDU } from './mouvement';
import { empiler } from './pile';
import { useReduit } from './useReduit';

interface Props {
  ouvert: boolean;
  fermer: () => void;
  titre: string;
  /** Garde le titre pour les lecteurs d'écran seulement. */
  titreCache?: boolean;
  /** « tiroir » : à droite. « feuille » : en bas sur téléphone, au centre ensuite. */
  forme?: 'tiroir' | 'feuille';
  /** Reste visible en bas, sous le pouce. */
  pied?: ReactNode;
  children: ReactNode;
}

const FORMES = {
  tiroir: 'inset-y-0 right-0 w-full max-w-[460px]',
  feuille: 'inset-x-0 bottom-0 max-h-[94svh] rounded-t-feuille tablette:inset-0 tablette:m-auto tablette:h-fit tablette:w-[min(94vw,500px)] tablette:rounded-feuille',
};

/** Le reste de la page devient inactif, Échap ferme, et le focus revient où il était. Les toasts restent accessibles. */
export function Panneau({ ouvert, ...reste }: Props) {
  return createPortal(<MotionConfig reducedMotion="user"><AnimatePresence>{ouvert && <Contenu key="panneau" {...reste} />}</AnimatePresence></MotionConfig>, document.body);
}

function Contenu({ fermer, titre, titreCache, forme = 'tiroir', pied, children }: Omit<Props, 'ouvert'>) {
  const reduit = useReduit();
  const idTitre = useId();
  const cadre = useRef<HTMLDivElement>(null);
  const boite = useRef<HTMLDivElement>(null);
  const surFermer = useEffectEvent(fermer);

  useEffect(() => {
    const avant = document.activeElement;
    const depiler = empiler(cadre.current!, () => surFermer());
    boite.current!.focus({ preventScroll: true });
    return () => {
      depiler();
      if (avant instanceof HTMLElement && avant.isConnected) avant.focus({ preventScroll: true });
    };
  }, []);

  const dehors = reduit ? { opacity: 0 } : forme === 'tiroir' ? { x: '105%' } : { y: '110%' };
  const dedans = reduit ? { opacity: 1 } : forme === 'tiroir' ? { x: 0 } : { y: 0 };
  return (
    <div ref={cadre} className="fixed inset-0 z-50">
      <motion.div aria-hidden="true" onClick={fermer} className="absolute inset-0 bg-ombre" initial={{ opacity: 0 }} animate={{ opacity: 0.62 }} exit={{ opacity: 0 }} transition={reduit ? FONDU : { duration: DUREE.ombre }} />
      <motion.div
        ref={boite} role="dialog" aria-modal="true" aria-labelledby={idTitre} tabIndex={-1}
        className={classes('absolute flex flex-col overflow-y-auto overscroll-contain bg-blanc px-[26px] pt-[26px] outline-none', FORMES[forme])}
        initial={dehors} animate={dedans} exit={dehors} transition={reduit ? FONDU : { duration: DUREE.panneau, ease: DOUX }}
      >
        <BoutonIcone icone="fermer" nom="Fermer" onClick={fermer} className="absolute top-3.5 right-3.5 z-10 bg-blanc" />
        <h2 id={idTitre} className={titreCache ? 'sr-only' : 'mb-3.5 pr-12 text-panneau'}>{titre}</h2>
        <div className="flex-1 pb-6">{children}</div>
        {pied && <div className="sticky bottom-0 -mx-[26px] bg-blanc px-[26px] pt-4 pb-[calc(24px+env(safe-area-inset-bottom))]">{pied}</div>}
      </motion.div>
    </div>
  );
}
