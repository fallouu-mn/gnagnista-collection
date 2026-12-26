import type { EnvoiVideo } from '@gnagnista/shared';
import { describe, expect, it, vi } from 'vitest';
import { ErreurAffichable } from '../../donnees/transport';
import { creerEnvoi, MORCEAU, type Morceau } from '../videos/envoi';
import { enRetard, nomVideo } from '../videos/modele';

const signature = (n: number): EnvoiVideo => ({ id: 'v1', cloudName: 'gc', apiKey: 'cle', timestamp: n, publicId: 'gnagnista/videos/v1', signature: `s${n}` });
const coupure = () => new ErreurAffichable('coupée', 'HORS_LIGNE', 0);
const refus = () => new ErreurAffichable('refusé', 'ENVOI_REFUSE', 400);
const signal = () => new AbortController().signal;

/** Un fichier de 2,5 morceaux. `issues` : ce que répond chaque appel, dans l'ordre. */
function essai(issues: (Error | null)[]) {
  const recus: Pick<Morceau, 'debut' | 'fin' | 'lot'>[] = [];
  const dits: { part: number; coupe: boolean }[] = [];
  let heure = 0;
  let signatures = 0;
  const preparer = vi.fn(async (_id?: string) => signature(++signatures));
  const envoi = creerEnvoi({ size: MORCEAU * 2.5 } as Blob, {
    preparer, maintenant: () => heure, patienter: async () => {},
    poster: async ({ debut, fin, lot, progres }) => {
      const issue = issues.shift() ?? null;
      progres((fin - debut) / 2);
      if (issue) throw issue;
      recus.push({ debut: debut / MORCEAU, fin: fin / MORCEAU, lot });
    },
  });
  return { envoi, recus, dits, preparer, lancer: (s = signal()) => envoi.lancer(s, (d) => dits.push(d)), avancer: (ms: number) => { heure += ms; } };
}

describe('envoi d’une vidéo', () => {
  it('part en morceaux, dans l’ordre, avec une progression qui ne recule pas', async () => {
    const e = essai([]);
    expect(await e.lancer()).toBe('v1');
    expect(e.recus).toEqual([{ debut: 0, fin: 1, lot: 'v1-0' }, { debut: 1, fin: 2, lot: 'v1-0' }, { debut: 2, fin: 2.5, lot: 'v1-0' }]);
    expect(e.dits.map((d) => d.part)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 0.9]);
    expect(e.preparer).toHaveBeenCalledTimes(1);
  });

  it('réessaie seul après une coupure, sans renvoyer ce qui est déjà arrivé', async () => {
    const e = essai([null, coupure(), new ErreurAffichable('panne', 'ENVOI_REFUSE', 503), null, null]);
    await e.lancer();
    expect(e.recus.map((r) => r.debut)).toEqual([0, 1, 2]);
    expect(e.dits.filter((d) => d.coupe)).toHaveLength(2);
  });

  it('s’arrête après plusieurs essais, puis reprend au même endroit avec « Réessayer »', async () => {
    const e = essai([null, ...Array.from({ length: 6 }, coupure)]);
    await expect(e.lancer()).rejects.toThrow('coupée');
    await e.lancer();
    expect(e.recus.map((r) => [r.debut, r.lot])).toEqual([[0, 'v1-0'], [1, 'v1-0'], [2, 'v1-0']]);
  });

  it('repart du début, dans un nouveau lot, si Cloudinary refuse', async () => {
    const e = essai([null, refus()]);
    await expect(e.lancer()).rejects.toThrow('refusé');
    await e.lancer();
    expect(e.recus.map((r) => [r.debut, r.lot])).toEqual([[0, 'v1-0'], [0, 'v1-1'], [1, 'v1-1'], [2, 'v1-1']]);
  });

  it('redemande une signature quand elle devient ancienne, pour la même vidéo', async () => {
    const e = essai([null, ...Array.from({ length: 6 }, coupure)]);
    await expect(e.lancer()).rejects.toThrow();
    e.avancer(50 * 60_000);
    await e.lancer();
    expect(e.preparer.mock.calls).toEqual([[undefined], ['v1']]);
  });

  it('s’arrête tout de suite quand la vendeuse quitte l’écran', async () => {
    const arret = new AbortController();
    const e = essai([null, coupure()]);
    const fini = e.envoi.lancer(arret.signal, ({ coupe }) => { if (coupe) arret.abort(new Error('partie')); });
    await expect(fini).rejects.toThrow('partie');
    expect(e.recus).toHaveLength(1);
  });
});

it('nomme une vidéo par son titre, ses articles, ou sa date', () => {
  const produits = [{ id: 'a', nom: 'Robe rouge' }, { id: 'b', nom: 'Robe verte' }] as Parameters<typeof nomVideo>[1];
  const v = { titre: 'Nouveautés', articles: ['b', 'a'], creeLe: '2026-12-26T10:00:00Z' };
  expect(nomVideo(v, produits)).toBe('Nouveautés');
  expect(nomVideo({ ...v, titre: '' }, produits)).toBe('Robe verte, Robe rouge');
  expect(nomVideo({ ...v, titre: '', articles: ['x'] }, produits)).toBe('Vidéo du 26 décembre');
});

it('dit qu’une préparation tarde après un quart d’heure', () => {
  const t = Date.parse('2026-12-26T10:00:00Z');
  const v = { prete: false, creeLe: '2026-12-26T10:00:00Z' };
  expect([enRetard(v, t + 60_000), enRetard(v, t + 16 * 60_000), enRetard({ ...v, prete: true }, t + 16 * 60_000)]).toEqual([false, true, false]);
});
