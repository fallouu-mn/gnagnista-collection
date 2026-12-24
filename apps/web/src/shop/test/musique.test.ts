import { expect, it } from 'vitest';
import { aProposer } from '../musique/lecteur';

it('la musique se propose une fois, puis respecte la réponse', () => {
  const maintenant = Date.parse('2026-12-24T12:00:00Z');
  const heures = (n: number) => String(maintenant - n * 3_600_000);
  expect(aProposer(null, maintenant)).toBe(true);
  expect(aProposer('oui', maintenant)).toBe(false);
  expect(aProposer('non', maintenant)).toBe(false);
  expect(aProposer(heures(11), maintenant)).toBe(false);
  expect(aProposer(heures(12), maintenant)).toBe(true);
  expect(aProposer('abîmé', maintenant)).toBe(true);
});
