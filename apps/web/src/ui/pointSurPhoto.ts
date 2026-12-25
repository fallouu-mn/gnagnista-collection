/** Un bouton posé sur une photo qui remplit son cadre. La boutique le place, l'admin le relève sous le doigt : un seul calcul, dans les deux sens. */
interface Point { x: number; y: number }

/** La photo remplit son cadre, coupée surtout par le bas : les visages restent. */
export const PHOTO_CADREE = 'absolute inset-0 size-full object-cover object-[50%_20%]';
const HAUT = 0.2;
/** Un bouton reste entier : jamais plus près du bord que cette part du cadre. */
const BORD = 0.13;

/** `ratio` : largeur de la photo divisée par sa hauteur. Le parent porte `container-type: size`. */
export function placer({ x, y }: Point, ratio: number): { left: string; top: string } {
  const borner = (valeur: string, unite: string) => `clamp(${BORD * 100}${unite}, ${valeur}, ${(1 - BORD) * 100}${unite})`;
  return {
    left: borner(`50cqw + max(100cqw, ${ratio * 100}cqh) * ${x / 100 - 0.5}`, 'cqw'),
    top: borner(`${HAUT * 100}cqh + max(100cqh, ${100 / ratio}cqw) * ${y / 100 - HAUT}`, 'cqh'),
  };
}

const borne = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** L'inverse : un endroit du cadre, en pixels, devient un point de la photo. */
export function relever(gauche: number, haut: number, cadre: { width: number; height: number }, ratio: number): Point {
  const { width: l, height: h } = cadre;
  const largeur = Math.max(l, h * ratio);
  const enPourCent = (part: number) => borne(Math.round(part * 1000) / 10, 0, 100);
  return {
    x: enPourCent(0.5 + (borne(gauche, l * BORD, l * (1 - BORD)) - l / 2) / largeur),
    y: enPourCent(HAUT + ((borne(haut, h * BORD, h * (1 - BORD)) - h * HAUT) * ratio) / largeur),
  };
}
