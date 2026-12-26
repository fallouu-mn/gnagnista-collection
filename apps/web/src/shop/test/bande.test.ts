import { expect, it } from 'vitest';
import { placer, trajet } from '../ruban/defile';

const motif = [{ debut: 0, largeur: 100 }, { debut: 120, largeur: 60 }];

it('la bande a assez de mots pour couvrir la vague pendant tout un tour', () => {
  const { tour, places } = placer(motif, 200, 1575);
  expect(tour).toBeGreaterThanOrEqual(1575 + 300);
  expect(tour % 200).toBe(0);
  expect(places).toHaveLength((tour / 200) * 2);
  for (const { depart } of places) { expect(depart).toBeGreaterThanOrEqual(0); expect(depart).toBeLessThan(1); }
  // Un motif plus long que la vague : une seule copie suffit.
  expect(placer(motif, 2100, 1575).places).toHaveLength(2);
});

it('chaque mot suit la vague de droite à gauche, puis continue tout droit hors de l’écran', () => {
  const t = trajet((d) => ({ x: d - 60, y: 80 }), 1575, 2000);
  expect(t[0]!.offset).toBe(0);
  expect(t.at(-1)!.offset).toBe(1);
  for (let i = 1; i < t.length; i++) { expect(t[i]!.offset).toBeGreaterThan(t[i - 1]!.offset); expect(t[i]!.x).toBeLessThan(t[i - 1]!.x); }
  expect(t.at(-1)).toMatchObject({ x: -210, y: 80, angle: 0 });
  // Une pente de 45 degrés se lit sur l'angle.
  expect(trajet((d) => ({ x: d * Math.SQRT1_2, y: d * Math.SQRT1_2 }), 1000, 1500)[10]!.angle).toBeCloseTo(45);
});
