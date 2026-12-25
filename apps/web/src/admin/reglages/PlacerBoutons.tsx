import { POINTS_DEPART } from '@gnagnista/shared';
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useId, useRef, useState } from 'react';
import { PHOTO_CADREE, placer, relever } from '../../ui';
import { LIEN } from '../composants/Page';
import type { Points } from './useDuos';

/** La photo, cadrée comme sur le téléphone d'une cliente. Chaque bouton se glisse au doigt, ou se déplace avec les flèches. */
export function PlacerBoutons({ image, points, noms, changer }: { image: string; points: Points | null; noms: [string, string]; changer: (p: Points | null) => void }) {
  const aide = useId();
  const [ratio, setRatio] = useState(0);
  const [dit, setDit] = useState('');

  /** `gauche` et `haut` : en pixels, dans le cadre. */
  const poser = (i: 0 | 1, gauche: number, haut: number, cadre: DOMRect) => {
    const [a, b] = POINTS_DEPART.map((p) => relever((p.x / 100) * cadre.width, (p.y / 100) * cadre.height, cadre, ratio)) as Points;
    const suite: Points = points ? [...points] : [a, b];
    const p = (suite[i] = relever(gauche, haut, cadre, ratio));
    changer(suite);
    return `${noms[i]} : ${Math.round(p.x)} % depuis la gauche, ${Math.round(p.y)} % depuis le haut`;
  };

  return (
    <div role="group" aria-label="Place des boutons" className="w-full max-w-[340px]">
      <p className="font-semibold">Les boutons +</p>
      <p id={aide} className="mt-1 text-note text-doux">Faites glisser chaque numéro sur sa tenue. Au clavier, utilisez les flèches.</p>
      <div className="relative mt-2 aspect-[1/1.12] overflow-clip bg-voile">
        <div className="absolute inset-0 scale-112" style={{ containerType: 'size' }}>
          <img src={image} alt="" draggable={false} onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} className={PHOTO_CADREE} />
          {ratio > 0 && ([0, 1] as const).map((i) => (
            <Poignee
              key={i} rang={i + 1} nom={noms[i]} aide={aide} dire={setDit} poser={(...ou) => poser(i, ...ou)}
              style={points ? placer(points[i], ratio) : { left: `${POINTS_DEPART[i].x}%`, top: `${POINTS_DEPART[i].y}%` }}
            />
          ))}
        </div>
      </div>
      {points && <button type="button" onClick={() => changer(null)} className={LIEN}>Remettre les boutons à leur place de départ</button>}
      <p aria-live="polite" className="sr-only">{dit}</p>
    </div>
  );
}

const PAS = 2;
const FLECHES: Record<string, [number, number]> = { ArrowLeft: [-PAS, 0], ArrowRight: [PAS, 0], ArrowUp: [0, -PAS], ArrowDown: [0, PAS] };
const milieu = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

interface PropsPoignee { rang: number; nom: string; aide: string; style: CSSProperties; dire: (texte: string) => void; poser: (gauche: number, haut: number, cadre: DOMRect) => string }

function Poignee({ rang, nom, aide, style, dire, poser }: PropsPoignee) {
  /** L'écart entre le doigt et le milieu du bouton : il ne saute pas quand on le saisit. */
  const prise = useRef({ x: 0, y: 0 });
  const saisir = (e: PointerEvent<HTMLButtonElement>) => {
    const m = milieu(e.currentTarget.getBoundingClientRect());
    prise.current = { x: m.x - e.clientX, y: m.y - e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const glisser = (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const cadre = e.currentTarget.parentElement!.getBoundingClientRect();
    poser(e.clientX + prise.current.x - cadre.left, e.clientY + prise.current.y - cadre.top, cadre);
  };
  const auClavier = (e: KeyboardEvent<HTMLButtonElement>) => {
    const pas = FLECHES[e.key];
    if (!pas) return;
    e.preventDefault();
    const cadre = e.currentTarget.parentElement!.getBoundingClientRect();
    const m = milieu(e.currentTarget.getBoundingClientRect());
    dire(poser(m.x - cadre.left + (pas[0] * cadre.width) / 100, m.y - cadre.top + (pas[1] * cadre.height) / 100, cadre));
  };
  return (
    <button
      type="button" aria-label={`Placer le bouton ${rang}, ${nom}`} aria-describedby={aide} style={style} onPointerDown={saisir} onPointerMove={glisser} onKeyDown={auClavier}
      className="absolute -m-[22px] grid size-touche cursor-grab touch-none place-items-center rounded-full bg-blanc text-[20px] leading-none font-bold text-vif shadow-[0_0_0_7px_#ffffff66] select-none active:cursor-grabbing"
    >{rang}</button>
  );
}
