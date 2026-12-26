import type { Reglages } from '@gnagnista/shared';
import { Fragment, useEffect, useRef } from 'react';
import { minuscule } from '../apropos/textesApropos';
import { useRideau } from '../cadre/etatRideau';
import { useAnimations } from '../composants/animations';
import { useAlEcran } from '../outils';
import { useReduit } from '../../ui';
import { placer, trajet } from './defile';

const VAGUE = 'M-60 78C240 8 420 150 720 84S1220 10 1500 88';
const LARGEUR = 1440;
const TEINTES = [['0', '#fbc4d6'], ['.2', '#fff'], ['.38', '#f9a9c4'], ['.6', '#ffe9f0'], ['.8', '#f7a0be'], ['1', '#fbd3e0']] as const;
/** Pixels du dessin par milliseconde. */
const VITESSE = 0.055;
/** Le téléphone demande moins d'animations : elle avance quand même, plus lentement. */
const VITESSE_REDUITE = 0.035;
/** La ligne d'écriture passe un peu sous le milieu du satin. */
const SOUS_LA_VAGUE = 9;

const ETOILE = '✦';

interface Etat { marche: boolean; reduit: boolean }

/** Tous les mots repartent du même instant : leurs écarts ne bougent jamais. */
function regler(mouvements: Animation[], { marche, reduit }: Etat): void {
  const instant = mouvements[0]?.currentTime ?? 0;
  for (const m of mouvements) {
    m.playbackRate = reduit ? VITESSE_REDUITE / VITESSE : 1;
    if (marche) m.play(); else m.pause();
    m.currentTime = instant;
  }
}

/**
 * Un ruban de satin entre l'ouverture et les promos. Le texte glisse dessus.
 * Chaque mot suit la vague avec son propre `transform`, confié une fois pour toutes au téléphone : rien n'est recalculé pendant qu'il défile.
 * Pas de `textPath` animé : Safari n'y compte pas les lettres comme Chrome, et la bande restait fixe sur iPhone.
 */
export function RubanDefilant({ reglages: { apropos, retrait } }: { reglages: Reglages }) {
  const cadre = useRef<HTMLDivElement>(null);
  const vague = useRef<SVGPathElement>(null);
  const modele = useRef<HTMLDivElement>(null);
  const bande = useRef<HTMLDivElement>(null);
  const mouvements = useRef<Animation[]>([]);
  const reduit = useReduit();
  const pause = useAnimations((a) => a.pause);
  const alEcran = useAlEcran(cadre);
  // Le satin d'abord, le texte ensuite : placer ses mots prend du temps, et sous le rideau personne ne les voit.
  const cache = useRideau((r) => r.etat !== 'fini');
  const phrases = ['Gnagnista Collection', apropos.zones && `Livraison ${minuscule(apropos.zones)}`, retrait && `Retrait sur place à ${retrait.ville}`, 'Wave et Orange Money', 'Commande sur WhatsApp'].filter((p): p is string => !!p);
  const texte = phrases.map((p) => `${p} ${ETOILE}`).join(' ');
  const mots = texte.split(' ');
  const marche = !pause && alEcran;
  const etat = useRef<Etat>({ marche, reduit });

  useEffect(() => {
    if (cache) return;
    const [ligne, piste, chemin] = [modele.current!, bande.current!, vague.current!];
    const longueur = chemin.getTotalLength();
    let largeur = 0;
    /** Les mots sont mesurés sur une ligne droite invisible, puis posés sur la vague. */
    const poser = () => {
      largeur = piste.clientWidth;
      const k = largeur / LARGEUR;
      const cadreLigne = ligne.getBoundingClientRect();
      if (!cadreLigne.width) return;
      const reperes = [...ligne.querySelectorAll('span')].map((e) => { const r = e.getBoundingClientRect(); return { texte: e.textContent, debut: (r.left - cadreLigne.left) / k, largeur: r.width / k }; });
      // Un repère vide, posé sur la ligne d'écriture : à quelle hauteur d'un mot elle passe.
      const ecriture = ligne.querySelector('i')!.getBoundingClientRect().bottom - cadreLigne.top - SOUS_LA_VAGUE * k;
      const { tour, places } = placer(reperes, cadreLigne.width / k, longueur);
      const etapes = trajet((d) => chemin.getPointAtLength(d), longueur, tour)
        .map(({ x, y, angle, offset }) => ({ offset, transform: `translate(${(x * k).toFixed(2)}px, ${(y * k).toFixed(2)}px) rotate(${angle.toFixed(3)}deg)` }));
      const duree = tour / VITESSE;
      const ancien = mouvements.current[0];
      const instant = ancien ? (Number(ancien.currentTime) / Number(ancien.effect!.getTiming().duration)) * duree : 0;
      mouvements.current.forEach((m) => m.cancel());
      mouvements.current = places.map(({ mot, depart }) => {
        const [e, moitie] = [document.createElement('span'), (reperes[mot]!.largeur * k) / 2];
        e.textContent = reperes[mot]!.texte;
        e.className = 'absolute';
        Object.assign(e.style, { left: `${-moitie}px`, top: `${-ecriture}px`, transformOrigin: `${moitie}px ${ecriture}px` });
        const m = e.animate(etapes, { duration: duree, delay: -depart * duree, iterations: Infinity });
        // L'écran a tourné : la bande reprend où elle en était.
        m.currentTime = instant;
        return m;
      });
      piste.replaceChildren(...mouvements.current.map((m) => (m.effect as KeyframeEffect).target!));
      regler(mouvements.current, etat.current);
    };
    const taille = new ResizeObserver(() => { if (piste.clientWidth !== largeur) poser(); });
    // Les mots n'ont leur vraie largeur qu'avec la bonne police. Elle tarde : on part quand même, et on reprend à son arrivée.
    let fini = false;
    const patience = setTimeout(() => taille.observe(piste), 1500);
    void document.fonts.load(getComputedStyle(ligne).font, texte).catch(() => undefined).then(() => {
      if (fini) return;
      clearTimeout(patience);
      if (largeur) poser(); else taille.observe(piste);
    });
    return () => { fini = true; clearTimeout(patience); taille.disconnect(); mouvements.current.forEach((m) => m.cancel()); mouvements.current = []; };
  }, [cache, texte]);

  useEffect(() => { etat.current = { marche, reduit }; regler(mouvements.current, etat.current); }, [marche, reduit]);

  return (
    <div ref={cadre} role="img" aria-label={`${phrases.join('. ')}.`} className="pointer-events-none relative z-3 -my-[120px] h-60 overflow-clip">
      <div aria-hidden="true" className="@container absolute top-1/2 left-1/2 aspect-[1440/170] w-[max(100%,1000px)] -translate-1/2">
        <svg viewBox="0 0 1440 170" className="absolute inset-0 size-full overflow-visible">
          <defs><linearGradient id="satin-defilant" x1="0" x2="1">{TEINTES.map(([ou, teinte]) => <stop key={ou} offset={ou} stopColor={teinte} />)}</linearGradient></defs>
          <path d={VAGUE} transform="translate(0 7)" fill="none" stroke="#a80c45" strokeOpacity={0.35} strokeWidth={58} />
          <path ref={vague} id="vague" d={VAGUE} fill="none" stroke="url(#satin-defilant)" strokeWidth={58} />
        </svg>
        {!cache && (
          <div className="absolute inset-0 font-titre text-[2.153cqw] leading-none whitespace-pre text-noir tablette:text-[1.875cqw]">
            {/* Trois espaces de chaque côté d'une étoile. */}
            <div ref={modele} className="invisible absolute top-0 left-0">
              {mots.map((m, i) => <Fragment key={i}><span>{m}</span>{m === ETOILE || mots[i + 1] === ETOILE ? '   ' : ' '}</Fragment>)}<i className="inline-block" />
            </div>
            <div ref={bande} data-bande className="absolute inset-0" />
          </div>
        )}
      </div>
    </div>
  );
}
