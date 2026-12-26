import type { Reglages } from '@gnagnista/shared';
import { useEffect, useRef } from 'react';
import { minuscule } from '../apropos/textesApropos';
import { useRideau } from '../cadre/etatRideau';
import { useAnimations } from '../composants/animations';
import { useAlEcran } from '../outils';
import { useReduit } from '../../ui';

const VAGUE = 'M-60 78C240 8 420 150 720 84S1220 10 1500 88';
const SEPARE = '   ✦   ';
const TEINTES = [['0', '#fbc4d6'], ['.2', '#fff'], ['.38', '#f9a9c4'], ['.6', '#ffe9f0'], ['.8', '#f7a0be'], ['1', '#fbd3e0']] as const;
/** La vague mesure 1 575 ; une lettre, en moyenne plus de 12 (11 par prudence). Juste assez de copies pour la couvrir : chaque lettre est replacée à chaque image. */
const copies = (motif: string) => Math.ceil(1600 / (motif.length * 11)) + 1;
/** Pixels du dessin par milliseconde. */
const VITESSE = 0.055;
/** Le téléphone demande moins d'animations : elle avance quand même, plus lentement. */
const VITESSE_REDUITE = 0.035;

/** Un ruban de satin entre l'ouverture et les promos. Le texte glisse dessus. */
export function RubanDefilant({ reglages: { apropos, retrait } }: { reglages: Reglages }) {
  const cadre = useRef<HTMLDivElement>(null);
  const texte = useRef<SVGTextPathElement>(null);
  const vitesse = useReduit() ? VITESSE_REDUITE : VITESSE;
  const pause = useAnimations((a) => a.pause);
  const alEcran = useAlEcran(cadre);
  // Le satin d'abord, le texte ensuite : placer ses lettres prend du temps, et sous le rideau personne ne les voit.
  const cache = useRideau((r) => r.etat !== 'fini');
  const phrases = ['Gnagnista Collection', apropos.zones && `Livraison ${minuscule(apropos.zones)}`, retrait && `Retrait sur place à ${retrait.ville}`, 'Wave et Orange Money', 'Commande sur WhatsApp'].filter((p): p is string => !!p);
  const motif = phrases.map((p) => p + SEPARE).join('');
  const ou = useRef(0);
  useEffect(() => {
    if (pause || !alEcran || cache) return;
    const t = texte.current!;
    let image = 0;
    let avant = performance.now();
    let largeur = 0;
    const pas = (maintenant: number) => {
      image = requestAnimationFrame(pas);
      // Mesurée une fois la police chargée et les lettres posées sur la vague.
      if (!largeur && document.fonts.status === 'loaded' && t.getNumberOfChars() >= motif.length) largeur = t.getSubStringLength(0, motif.length);
      if (largeur) ou.current = (ou.current + Math.min(60, maintenant - avant) * vitesse) % largeur;
      avant = maintenant;
      t.setAttribute('startOffset', String(-ou.current));
    };
    image = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(image);
  }, [vitesse, pause, alEcran, cache, motif]);
  return (
    <div ref={cadre} role="img" aria-label={`${phrases.join('. ')}.`} className="pointer-events-none relative z-3 -my-[120px] h-60 overflow-clip">
      <svg viewBox="0 0 1440 170" aria-hidden="true" className="absolute top-1/2 left-1/2 w-[max(100%,1000px)] max-w-none -translate-1/2 overflow-visible">
        <defs>
          <linearGradient id="satin-defilant" x1="0" x2="1">{TEINTES.map(([ou, teinte]) => <stop key={ou} offset={ou} stopColor={teinte} />)}</linearGradient>
          <path id="vague" d={VAGUE} />
        </defs>
        <path d={VAGUE} transform="translate(0 7)" fill="none" stroke="#a80c45" strokeOpacity={0.35} strokeWidth={58} />
        <path d={VAGUE} fill="none" stroke="url(#satin-defilant)" strokeWidth={58} />
        {!cache && <text dy="9" className="fill-noir font-titre text-[31px] whitespace-pre tablette:text-[27px]"><textPath ref={texte} href="#vague">{motif.repeat(copies(motif))}</textPath></text>}
      </svg>
    </div>
  );
}
