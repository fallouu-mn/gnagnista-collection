import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Module from '../src/donnees/version';

let v: typeof Module;
const relire = vi.fn();
beforeEach(async () => {
  vi.resetModules();
  relire.mockClear();
  v = await import('../src/donnees/version');
  v.surChangement(relire);
});

describe('numéro de la boutique', () => {
  it('la première réponse sert de repère, et le même numéro ne relit rien', () => {
    v.noterVersion('5', v.prendreRang());
    v.noterVersion('5', v.prendreRang());
    expect(relire).not.toHaveBeenCalled();
  });
  it('un numéro neuf relit une fois', () => {
    v.noterVersion('5', v.prendreRang());
    v.noterVersion('6', v.prendreRang());
    v.noterVersion('6', v.prendreRang());
    expect(relire).toHaveBeenCalledTimes(1);
  });
  it('une vieille réponse arrivée en retard relit aussi, sans tourner en rond', () => {
    const [ancienne, recente] = [v.prendreRang(), v.prendreRang()];
    v.noterVersion('6', recente);
    v.noterVersion('5', ancienne);
    expect(relire).toHaveBeenCalledTimes(1);
    v.noterVersion('6', v.prendreRang());
    expect(relire).toHaveBeenCalledTimes(1);
  });
  it('un numéro plus petit après un redémarrage est suivi comme un autre', () => {
    v.noterVersion('9', v.prendreRang());
    v.noterVersion('2', v.prendreRang());
    v.noterVersion('2', v.prendreRang());
    expect(relire).toHaveBeenCalledTimes(1);
  });
  it('n’appelle plus une page fermée', () => {
    v.surChangement(relire)();
    v.noterVersion('1', v.prendreRang());
    v.noterVersion('2', v.prendreRang());
    expect(relire).not.toHaveBeenCalled();
  });
});
