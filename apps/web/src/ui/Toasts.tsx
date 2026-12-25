import { type ComponentType, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { type MessageToast, useToasts } from './toast';

/** À placer une seule fois, à la racine. En haut sur téléphone, en bas à gauche ensuite. La carte et ses gestes se chargent après la page. */
export function Toasts() {
  const ouvert = useToasts((s) => s.ouvert);
  const [etat, setEtat] = useState<{ Cartes: ComponentType | null; ratee: boolean }>({ Cartes: null, ratee: false });
  const { Cartes, ratee } = etat;
  const voulu = ouvert !== null;
  useEffect(() => {
    if (Cartes) return;
    const charger = () => { import('./CarteToast').then((m) => setEtat({ Cartes: m.Cartes, ratee: false }), () => setEtat({ Cartes: null, ratee: true })); };
    if (voulu) { charger(); return; }
    const minuterie = setTimeout(charger, 2500);
    return () => clearTimeout(minuterie);
  }, [voulu, Cartes]);
  return createPortal(
    // Toujours présent : les lecteurs d'écran annoncent ce qui y arrive, sans couper la lecture en cours.
    <div role="status" aria-label="Messages" aria-live="polite" className="pointer-events-none fixed top-16 left-3 z-80 grid w-[min(400px,calc(100vw-24px))] tablette:top-auto tablette:bottom-6 tablette:left-6">
      {Cartes ? <Cartes /> : ouvert && ratee && <Simple message={ouvert} />}
    </div>,
    document.body,
  );
}

/** Le réseau est tombé avant l'arrivée de la carte : le message se lit quand même. */
function Simple({ message }: { message: MessageToast }) {
  return <p className="bg-blanc p-4 font-medium shadow-toast">{message.texte}{message.detail && <small className="block text-note text-doux">{message.detail}</small>}</p>;
}
