import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { BoutonIcone } from './Bouton';
import { classes } from './classes';
import { DOUX, DUREE, FONDU } from './mouvement';
import { fermerToast, useToasts } from './toast';

const TELEPHONE = '(max-width: 760px)';
const useTelephone = () => useSyncExternalStore(
  (rappel) => { const m = matchMedia(TELEPHONE); m.addEventListener('change', rappel); return () => m.removeEventListener('change', rappel); },
  () => matchMedia(TELEPHONE).matches,
);

/** Un message qui sort déjà ne ferme pas celui qui le remplace : sinon « Annuler » partirait avec lui. */
const fermerSi = (cle: string) => { if (useToasts.getState().ouvert?.cle === cle) fermerToast(); };

/** Ferme après `duree`, sauf pendant une pause. Une nouvelle `version` relance le compte. */
function useMinuterie({ cle, duree, version }: { cle: string; duree: number | null; version: number }, pause: boolean) {
  const reste = useRef({ version, ms: duree });
  useEffect(() => {
    if (reste.current.version !== version) reste.current = { version, ms: duree };
    const { ms } = reste.current;
    if (ms === null || pause) return;
    const debut = performance.now();
    const minuterie = setTimeout(() => fermerSi(cle), ms);
    return () => {
      clearTimeout(minuterie);
      reste.current.ms = ms - (performance.now() - debut);
    };
  }, [cle, duree, version, pause]);
}

/** À placer une seule fois, à la racine. En haut sur téléphone, en bas à gauche ensuite. */
export function Toasts() {
  const ouvert = useToasts((s) => s.ouvert);
  return createPortal(
    // Toujours présent : les lecteurs d'écran annoncent ce qui y arrive, sans couper la lecture en cours.
    <div role="status" aria-label="Messages" aria-live="polite" className="pointer-events-none fixed top-16 left-3 z-80 grid w-[min(400px,calc(100vw-24px))] tablette:top-auto tablette:bottom-6 tablette:left-6">
      <AnimatePresence>{ouvert && <Carte key={ouvert.cle} />}</AnimatePresence>
    </div>,
    document.body,
  );
}

function Carte() {
  const actuel = useToasts((s) => s.ouvert);
  // Pendant la sortie, le magasin est vide ou contient déjà le suivant : on garde ce qu'on affichait.
  const [montre, setMontre] = useState(actuel!);
  if (actuel && actuel.cle === montre.cle && actuel !== montre) setMontre(actuel);
  const [pause, setPause] = useState(false);
  // Sur un téléphone lent, le message peut arriver en retard : le temps de lecture part quand il est posé, pas avant.
  const [pose, setPose] = useState(false);
  const attend = pause || !pose;
  const reduit = useReducedMotion();
  const telephone = useTelephone();
  useMinuterie(montre, attend);

  const dehors = reduit ? { opacity: 0 } : telephone ? { y: '-220%' } : { x: '-120%' };
  const bouton = montre.annuler ? { texte: 'Annuler', faire: montre.annuler } : montre.action;
  return (
    <motion.div
      className="pointer-events-auto relative col-start-1 row-start-1 flex items-center gap-3.5 overflow-hidden bg-blanc py-3 pr-4 pl-3 shadow-toast"
      initial={dehors} animate={reduit ? { opacity: 1 } : { x: 0, y: 0 }}
      exit={{ ...dehors, transition: reduit ? FONDU : { duration: DUREE.toastSortie, ease: 'easeIn' } }}
      transition={reduit ? FONDU : { duration: DUREE.toast, ease: DOUX }}
      onAnimationComplete={() => setPose(true)}
      drag={reduit ? false : telephone ? true : 'x'} dragSnapToOrigin dragElastic={0.6}
      onDragEnd={(_, { offset }) => { if (Math.abs(offset.x) > 50 || offset.y < -30) fermerSi(montre.cle); }}
      onHoverStart={() => setPause(true)} onHoverEnd={() => setPause(false)}
      onFocus={() => setPause(true)} onBlur={() => setPause(false)}
    >
      {montre.image && <img src={montre.image} alt="" draggable={false} className="h-[66px] w-[52px] shrink-0 object-cover" />}
      <p className={classes('min-h-touche flex-1 content-center leading-[1.35] font-medium', !montre.image && 'pl-1')}>
        {montre.texte}
        {montre.detail && <small className="block text-note text-doux">{montre.detail}</small>}
      </p>
      {bouton && <button type="button" onClick={() => { fermerSi(montre.cle); bouton.faire(); }} className="min-h-touche shrink-0 font-bold text-vif">{bouton.texte}</button>}
      {montre.erreur && <BoutonIcone icone="fermer" nom="Fermer le message" onClick={() => fermerSi(montre.cle)} />}
      {montre.duree === null
        ? <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-erreur" />
        : <span key={montre.version} aria-hidden="true" style={{ animationDuration: `${montre.duree}ms`, animationPlayState: attend ? 'paused' : 'running' }} className="absolute inset-x-0 bottom-0 h-1 origin-left animate-ruban bg-ruban" />}
    </motion.div>
  );
}
