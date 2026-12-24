import { expect, it } from 'vitest';
import { partDessinee, tracer } from '../ruban/trace';

it('le ruban avance avec le défilement, même là où il remonte un peu', () => {
  const hauteurs = [100, 200, 200, 400, 500];
  expect(partDessinee(hauteurs, 50)).toBe(0);
  expect(partDessinee(hauteurs, 150)).toBeCloseTo(0.125);
  expect(partDessinee(hauteurs, 300)).toBeCloseTo(0.625);
  expect(partDessinee(hauteurs, 900)).toBe(1);
});

it('il finit juste au-dessus du message de commande', () => {
  const chemin = tracer({ largeur: 390, telephone: true, nouveautes: { haut: 1200, hauteur: 1500, gauche: 18 }, etapes: { haut: 5000 }, noeud: { gauche: 18, haut: 5600, largeur: 354 } });
  expect(chemin).toMatch(/ 195 5592$/);
  expect(chemin).not.toMatch(/NaN|undefined/);
});
