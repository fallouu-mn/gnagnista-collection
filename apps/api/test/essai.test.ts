/** L'essai gratuit : hors de Google, et la page qui dit si le serveur distingue deux visiteuses. */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lireConfig } from '../src/config';
import { creerMonde, type Monde } from './outils/monde';

let dossier: string;
const mondes: Monde[] = [];
const monde = async (env: Record<string, string>) => { const m = await creerMonde({ dossierSite: dossier, env }); mondes.push(m); return m; };
beforeAll(async () => {
  dossier = await mkdtemp(join(tmpdir(), 'gnagnista-essai-'));
  await writeFile(join(dossier, 'index.html'), await readFile(new URL('../../web/index.html', import.meta.url), 'utf8'));
});
afterAll(async () => {
  await Promise.all(mondes.map((m) => m.fermer()));
  await rm(dossier, { recursive: true, force: true });
});

/** Comme derrière Render : la visiteuse, puis les relais, du plus loin au plus proche. */
const depuis = (adresse: string, relais: string[], debut: string[] = []) => ({ 'X-Forwarded-For': [...debut, adresse, ...relais].join(', '), 'CF-Connecting-IP': adresse });
const voir = async (m: Monde, entetes: Record<string, string>) => {
  const { corps, entetes: recues } = await m.appeler<string>('/essai', { entetes });
  return { corps, recues, code: /id="code">([^<]+)</.exec(corps)?.[1], verdict: /id="verdict">([^<]+)</.exec(corps)?.[1] };
};

describe('ESSAI=1', () => {
  it('demande à Google de tout ignorer, et le laisse lire cette consigne', async () => {
    const m = await monde({ ESSAI: '1' });
    for (const page of ['/', '/boutique', '/produit/inconnu', '/api/settings', '/sitemap.xml', '/robots.txt']) {
      expect((await m.appeler(page)).entetes.get('x-robots-tag'), page).toBe('noindex, nofollow');
    }
    expect((await m.appeler<string>('/robots.txt')).corps).toBe('User-agent: *\nDisallow:\n');
  });
  it('ne change rien une fois la boutique ouverte', async () => {
    const m = await monde({ ESSAI: '0' });
    expect((await m.appeler('/')).entetes.get('x-robots-tag')).toBeNull();
    expect((await m.appeler<string>('/robots.txt')).corps).toContain('Sitemap:');
    expect((await m.appeler<string>('/essai')).corps).not.toContain('id="code"');
  });
});

describe('page de contrôle', () => {
  it('voit deux visiteuses quand le nombre de relais est juste, même si l’une invente une adresse', async () => {
    const m = await monde({ ESSAI: '1', RELAIS: '3' });
    const relais = ['172.70.1.1', '10.0.0.9'];
    const a = await voir(m, depuis('41.82.0.1', relais));
    const b = await voir(m, depuis('41.82.0.2', relais));
    expect([a.verdict, b.verdict]).toEqual(Array(2).fill('Bon réglage : le serveur vous reconnaît bien.'));
    expect(a.code).toMatch(/^[0-9A-Z]{5}$/);
    expect(a.code).not.toBe(b.code);
    expect((await voir(m, depuis('41.82.0.1', ['172.70.9.9', '10.0.0.4'], ['1.2.3.4']))).code).toBe(a.code);
    expect(a.recues.get('cache-control')).toBe('no-store');
  });
  it('dit quelle valeur mettre quand il prend tout le monde pour une seule visiteuse', async () => {
    const m = await monde({ ESSAI: '1' });
    const relais = ['172.70.1.1', '10.0.0.9'];
    const a = await voir(m, depuis('41.82.0.1', relais));
    expect(a.code).toBe((await voir(m, depuis('41.82.0.2', relais))).code);
    expect(a.verdict).toBe('Mauvais réglage. Dans Render, page Environment, ajoutez RELAIS avec la valeur 3.');
    expect((await voir(m, { 'X-Forwarded-For': '41.82.0.1' })).verdict).toContain('comparez les codes');
  });
  it('n’affiche et n’écrit aucune adresse', async () => {
    const m = await monde({ ESSAI: '1', RELAIS: '2' });
    const { corps } = await voir(m, depuis('41.82.0.1', ['172.70.1.1']));
    expect(corps + m.journal.join('')).not.toMatch(/41\.82|172\.70|127\.0\.0\.1/);
    expect(await m.base.visitor.count()).toBe(0);
  });
  it('refuse un nombre de relais absurde', () => {
    expect(lireConfig({}).relais).toBe(1);
    for (const RELAIS of ['0', '9', 'deux']) expect(() => lireConfig({ RELAIS })).toThrow(/RELAIS/);
  });
});
