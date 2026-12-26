import { expect, it } from 'vitest';
import { hauteursDe, partDessinee, tracer } from '../ruban/trace';

it('le ruban avance avec le défilement, même là où il remonte un peu', () => {
  const hauteurs = [100, 200, 200, 400, 500];
  expect(partDessinee(hauteurs, 50)).toBe(0);
  expect(partDessinee(hauteurs, 150)).toBeCloseTo(0.125);
  expect(partDessinee(hauteurs, 300)).toBeCloseTo(0.625);
  expect(partDessinee(hauteurs, 900)).toBe(1);
});

it('les hauteurs suivent le tracé à distance égale, sans jamais redescendre', () => {
  expect(hauteursDe('M 0 0 L 0 100', 4)).toEqual([0, 25, 50, 75, 100]);
  // Un aller-retour : la hauteur atteinte reste acquise.
  expect(hauteursDe('M 0 0 L 0 100 L 0 50 L 0 100', 4)).toEqual([0, 50, 100, 100, 100]);
  // Un quart de cercle de rayon 100, puis son miroir écrit avec S : la moitié du chemin est à 100.
  const cercle = hauteursDe('M 0 0 C 55.23 0, 100 44.77, 100 100 S 144.77 200, 200 200', 2);
  expect(cercle[1]).toBeCloseTo(100, 0);
  expect(cercle[2]).toBeCloseTo(200, 5);
});

it('il finit juste au-dessus du message de commande', () => {
  const chemin = tracer({ largeur: 390, telephone: true, nouveautes: { haut: 1200, hauteur: 1500, gauche: 18, bas: 2628 }, etapes: { haut: 5000, bas: 5508 }, noeud: { gauche: 18, haut: 5600, largeur: 354 } });
  expect(chemin).toMatch(/ 195 5592$/);
  expect(chemin).not.toMatch(/NaN|undefined/);
});
