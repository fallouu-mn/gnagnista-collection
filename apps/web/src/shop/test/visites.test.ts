import type { EnvoiEvenements } from '@gnagnista/shared';
import { EvenementsSchema } from '@gnagnista/shared';
import { beforeEach, expect, it, vi } from 'vitest';

const garde = new Map<string, string>();
const memoire = { getItem: (c: string) => garde.get(c) ?? null, setItem: (c: string, v: string) => garde.set(c, v), removeItem: (c: string) => garde.delete(c) };
const connexion = { onLine: true, userAgent: 'Mozilla/5.0' };
vi.stubGlobal('localStorage', memoire);
vi.stubGlobal('window', { localStorage: memoire });
vi.stubGlobal('navigator', connexion);
vi.stubGlobal('location', { search: '?src=tiktok', hostname: 'gnagnista.example' });
vi.stubGlobal('document', { referrer: '' });
const envois: EnvoiEvenements[] = [];
vi.mock('../../donnees/boutique', () => ({ boutique: { evenements: (e: EnvoiEvenements) => envois.push(e) } }));
const { choisirSuivi, envoyer, noter, noterRecherche, provenanceDe } = await import('../visites/visites');

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-24T12:00:00Z') });
  envoyer();
  envois.length = 0;
  connexion.onLine = true;
  choisirSuivi(true);
});

it('groupe les actions, avec un numéro anonyme toujours le même', () => {
  noter('PAGE', { detail: '/' });
  noter('PANIER_AJOUT', { produitId: 'p1', detail: 'taille M' });
  expect(envois).toEqual([]);
  envoyer();
  noter('PAGE', { detail: '/boutique' });
  vi.advanceTimersByTime(15_000);
  expect(envois.map((e) => e.evenements.length)).toEqual([2, 1]);
  expect(envois[0]).toMatchObject({ provenance: 'tiktok', visiteuse: expect.stringMatching(/^[\da-f]{32}$/) });
  expect(envois[1]!.visiteuse).toBe(envois[0]!.visiteuse);
  // Exactement ce que le serveur accepte.
  envois.forEach((e) => expect(EvenementsSchema.safeParse(e).success).toBe(true));
  envoyer();
  expect(envois).toHaveLength(2);
});

it('ne dépasse jamais 50 actions, ni 120 lettres, et ignore un double geste', () => {
  for (let i = 0; i < 60; i++) noter('PAGE', { detail: `/${i}` });
  envoyer();
  expect(envois.map((e) => e.evenements.length)).toEqual([50, 10]);
  noter('RECHERCHE', { detail: 'a'.repeat(300) });
  noter('RECHERCHE', { detail: 'a'.repeat(300) });
  envoyer();
  expect(envois[2]!.evenements.map((e) => e.detail!.length)).toEqual([120]);
});

it('garde les actions sans connexion, et note la recherche une fois la frappe finie', () => {
  connexion.onLine = false;
  ['r', 'ro', 'robe'].forEach((t) => { noterRecherche(t); vi.advanceTimersByTime(200); });
  vi.advanceTimersByTime(20_000);
  expect(envois).toEqual([]);
  connexion.onLine = true;
  envoyer();
  expect(envois[0]!.evenements).toMatchObject([{ action: 'RECHERCHE', detail: 'robe' }]);
});

it('refuser arrête tout et efface le numéro', () => {
  noter('PAGE', { detail: '/' });
  envoyer();
  expect(garde.has('gc-visiteuse')).toBe(true);
  noter('PAGE', { detail: '/promos' });
  choisirSuivi(false);
  noter('PAGE', { detail: '/boutique' });
  noterRecherche('robe');
  vi.advanceTimersByTime(60_000);
  envoyer();
  expect(envois).toHaveLength(1);
  expect(garde.has('gc-visiteuse')).toBe(false);
  expect(garde.get('gc-suivi')).toBe('non');
});

it('la provenance vient du lien, puis du site d’avant, puis de l’app', () => {
  const de = (recherche: string, avant: string, app = '') => provenanceDe(recherche, avant, 'gnagnista.example', app);
  expect(de('?src=snapchat', 'https://www.google.com/search?q=robe')).toBe('snapchat');
  expect(de('', 'https://www.google.com/search?q=robe')).toBe('google.com');
  expect(de('', 'https://gnagnista.example/boutique')).toBeUndefined();
  expect(de('', '', 'Mozilla musical_ly_2024 BytedanceWebview')).toBe('tiktok');
  expect(de('', '')).toBeUndefined();
});
