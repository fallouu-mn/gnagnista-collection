/** Les vidéos d'accueil et la musique du site passent par Cloudinary, avec les fichiers du site en secours. */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { signer } from '../src/services/cloudinary';
import { relierMediasDuSite } from '../src/services/medias-du-site';
import { creerMonde, type Monde } from './outils/monde';

let m: Monde;
let dossier: string;
/** Un faux Cloudinary : ce qu'il garde, et ce qu'on lui a demandé. */
const garde = new Set<string>();
const envois: FormData[] = [];
let panne: 'refus' | 'reseau' | null = null;
const reseau = (async (adresse: string, { method, body }: RequestInit) => {
  if (panne === 'reseau') throw new TypeError('fetch failed https://res.cloudinary.com/secret');
  if (method === 'HEAD') return new Response(null, { status: garde.has(/\/(gnagnista\/.*)\.\w+$/.exec(adresse)![1]!) ? 200 : 404 });
  if (panne === 'refus') return new Response('{}', { status: 401 });
  const corps = body as FormData;
  envois.push(corps);
  garde.add(corps.get('public_id') as string);
  return Response.json({});
}) as typeof fetch;
const voir = (chemin: string, options: RequestInit = {}) => fetch(m.url + chemin, { redirect: 'manual', ...options });

beforeAll(async () => {
  dossier = await mkdtemp(join(tmpdir(), 'gnagnista-medias-'));
  await mkdir(join(dossier, 'videos'));
  await writeFile(join(dossier, 'index.html'), '<div id="racine"></div>');
  await writeFile(join(dossier, 'ambiance.mp3'), 'son');
  await writeFile(join(dossier, 'videos', 'v1.mp4'), 'film');
  m = await creerMonde({ dossierSite: dossier, reseau, env: { CLOUDINARY_CLOUD_NAME: 'gc', CLOUDINARY_API_KEY: '1', CLOUDINARY_API_SECRET: 'secret' } });
});
afterAll(async () => { await m.fermer(); await rm(dossier, { recursive: true, force: true }); });
beforeEach(() => { garde.clear(); envois.length = 0; panne = null; m.ctx.mediasDuSite.clear(); m.journal.length = 0; });

it('envoie une seule fois ce qui manque, puis renvoie la cliente vers Cloudinary', async () => {
  await relierMediasDuSite(m.ctx, dossier);
  await relierMediasDuSite(m.ctx, dossier);
  expect(envois).toHaveLength(2);
  const { file: _fichier, api_key: _cle, signature, ...signes } = Object.fromEntries(envois[0]!) as Record<string, string>;
  expect(signature).toBe(signer(signes, 'secret'));
  const [video, son] = await Promise.all([voir('/videos/v1.mp4'), voir('/ambiance.mp3')]);
  expect([video.status, video.headers.get('cache-control')]).toEqual([302, 'public, max-age=86400']);
  expect(video.headers.get('location')).toMatch(/^https:\/\/res\.cloudinary\.com\/gc\/video\/upload\/f_mp4,vc_h264,q_auto\/v1\/gnagnista\/site\/videos\/v1-[0-9a-f]{10}\.mp4$/);
  expect(son.headers.get('location')).toMatch(/\/video\/upload\/v1\/gnagnista\/site\/ambiance-[0-9a-f]{10}\.mp3$/);
});
it('garde le fichier du site en secours, en entier ou par morceaux', async () => {
  await relierMediasDuSite(m.ctx, dossier);
  expect(await (await voir('/videos/v1.mp4?secours')).text()).toBe('film');
  const morceau = await voir('/ambiance.mp3?secours', { headers: { Range: 'bytes=1-2' } });
  expect([morceau.status, await morceau.text()]).toEqual([206, 'on']);
  expect((await voir('/videos/absente.mp4')).status).toBe(404);
});
it.each(['refus', 'reseau'] as const)('sert ses propres fichiers si Cloudinary est en panne (%s), sans rien dire de secret', async (genre) => {
  await relierMediasDuSite(m.ctx, dossier);
  garde.clear();
  panne = genre;
  await relierMediasDuSite(m.ctx, dossier);
  expect(await (await voir('/videos/v1.mp4')).text()).toBe('film');
  expect(m.journal.join('')).toContain('nouvel essai dans une heure');
  expect(m.journal.join('')).not.toMatch(/secret|cloudinary\.com/);
});
