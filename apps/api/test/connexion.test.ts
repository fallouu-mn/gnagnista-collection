import { EventEmitter } from 'node:events';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { ouvrirBase } from '../src/base';
import { enregistrerCompte } from '../src/services/connexion';
import { creerCompte, creerCompteDuSite } from '../src/scripts/compte';
import type { Terminal } from '../src/scripts/terminal';
import { creerMonde, type Monde } from './outils/monde';
import { versBase } from './outils/postgres';

const EMAIL = 'vendeuse@exemple.test';
const MDP = 'mot-de-passe-de-test';
let m: Monde;
beforeAll(async () => {
  m = await creerMonde();
  await enregistrerCompte(m.base, EMAIL, MDP);
});
afterAll(() => m.fermer());
beforeEach(() => m.horloge.avancer(16 * 60_000));

const entrer = (motDePasse = MDP, email = EMAIL, entetes?: Record<string, string>) => m.appeler('/api/admin/login', { methode: 'POST', corps: { email, motDePasse }, entetes });
const cookieDe = (r: { entetes: Headers }) => r.entetes.get('set-cookie')!.split(';')[0]!;
const moi = (cookie?: string) => m.appeler('/api/admin/moi', { cookie });

describe('connexion', () => {
  it('ouvre une session dans un cookie protégé, puis la ferme', async () => {
    const r = await entrer(MDP, '  Vendeuse@Exemple.test '.trim());
    expect([r.statut, r.corps]).toEqual([200, { email: EMAIL }]);
    for (const attribut of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/api']) expect(r.entetes.get('set-cookie')).toContain(attribut);
    const cookie = cookieDe(r);
    const [session] = await m.base.session.findMany();
    expect(cookie).not.toContain(session!.id);
    expect([(await moi(cookie)).statut, (await moi(cookie)).entetes.get('cache-control')]).toEqual([200, 'no-store']);
    expect((await m.base.adminUser.findFirstOrThrow()).derniereConnexion).not.toBeNull();

    expect((await m.appeler('/api/admin/logout', { methode: 'POST', cookie })).statut).toBe(204);
    expect((await moi(cookie)).statut).toBe(401);
    expect(await m.base.session.count()).toBe(0);
  });
  it('garde le mot de passe haché avec Argon2id', async () => {
    const { motDePasse } = await m.base.adminUser.findFirstOrThrow();
    expect(motDePasse).toMatch(/^\$argon2id\$/);
  });
  it('donne la même erreur pour un e-mail inconnu et un mauvais mot de passe', async () => {
    const [a, b] = [await entrer('faux'), await entrer(MDP, 'autre@exemple.test')];
    expect([a.statut, a.corps]).toEqual([401, { erreur: { code: 'CONNEXION_REFUSEE', message: 'E-mail ou mot de passe incorrect.' } }]);
    expect([b.statut, b.corps]).toEqual([a.statut, a.corps]);
  });
  it('bloque après 5 essais, même envoyés ensemble et avec le bon mot de passe, pendant un quart d’heure', async () => {
    const essais = await Promise.all(Array.from({ length: 8 }, () => entrer('faux')));
    expect(essais.map((r) => r.statut).sort()).toEqual([401, 401, 401, 401, 401, 429, 429, 429]);
    expect((await entrer()).corps.erreur.code).toBe('TROP_DE_DEMANDES');
    m.horloge.avancer(16 * 60_000);
    expect((await entrer()).statut).toBe(200);
  });
  it('refuse une session expirée, un cookie inventé, et une écriture venue d’un autre site', async () => {
    const cookie = cookieDe(await entrer());
    expect((await moi('gc_session=nimporte')).statut).toBe(401);
    for (const Origin of ['https://ailleurs.test', 'null', '']) {
      expect((await m.appeler('/api/admin/logout', { methode: 'POST', cookie, entetes: { Origin } })).corps.erreur.code).toBe('ORIGINE_REFUSEE');
    }
    expect((await entrer(MDP, EMAIL, { Origin: 'https://ailleurs.test' })).statut).toBe(403);
    expect((await moi(cookie)).statut).toBe(200);
    m.horloge.avancer(31 * 86_400_000);
    expect((await moi(cookie)).statut).toBe(401);
  });
  it('n’écrit ni e-mail ni mot de passe dans le journal', async () => {
    m.journal.length = 0;
    await entrer();
    await expect.poll(() => m.journal.length).toBe(1);
    expect(m.journal[0]).not.toMatch(/exemple\.test|mot-de-passe/);
  });
});

/** Un faux terminal, qui répond à chaque question. */
const terminal = (reponses: string[], isTTY = true) => {
  const ecran: string[] = [];
  const entree = Object.assign(new EventEmitter(), {
    isTTY, setRawMode: () => entree, setEncoding: () => entree, pause: () => entree,
    resume: () => { const r = reponses.shift(); setTimeout(() => entree.emit('data', r === undefined ? '\u0003' : `${r}\r`)); return entree; },
  });
  return { t: { entree, sortie: { write: (x: string) => { ecran.push(x); return true; } } } as unknown as Terminal, ecran };
};

describe('npm run admin:create', () => {
  it('crée un compte sans jamais afficher le mot de passe', async () => {
    const { t, ecran } = terminal(['pas-un-email', 'Nouvelle@Exemple.test', 'court', 'secret-tres-long', 'autre-chose-ici', 'secret-tres-longX\u007f', 'secret-tres-long']);
    await creerCompte(m.base, t);
    expect(ecran.join('')).toContain('Compte créé.');
    expect(ecran.join('')).not.toMatch(/secret|court/);
    expect((await entrer('secret-tres-long', 'nouvelle@exemple.test')).statut).toBe(200);
  });
  it('change le mot de passe d’un compte existant après un « oui », et ferme ses sessions', async () => {
    const cookie = cookieDe(await entrer());
    const non = terminal([EMAIL, 'non']);
    await creerCompte(m.base, non.t);
    expect((await moi(cookie)).statut).toBe(200);
    await creerCompte(m.base, terminal([EMAIL, 'oui', 'nouveau-mot-de-passe', 'nouveau-mot-de-passe']).t);
    expect((await moi(cookie)).statut).toBe(401);
    expect((await entrer('nouveau-mot-de-passe')).statut).toBe(200);
  });
  it('s’arrête sans rien faire avec Ctrl+C ou hors d’un terminal', async () => {
    const avant = await m.base.adminUser.count();
    await expect(creerCompte(m.base, terminal(['a@exemple.test']).t)).rejects.toThrow('Annulé.');
    await expect(creerCompte(m.base, terminal([], false).t)).rejects.toThrow('terminal');
    expect(await m.base.adminUser.count()).toBe(avant);
  });
});

describe('npm run admin:site', () => {
  /** L'adresse demandée, au lieu de celle de .env. La vraie base de test répond à sa place. */
  const ouvrir = (demandees: string[], adresse = versBase(inject('serveurPg'), m.nomBase)) => ((lue: string) => { demandees.push(lue); return ouvrirBase(adresse); }) as typeof ouvrirBase;
  const ADRESSE = 'postgresql://gnagna:motsecret@ep-essai.neon.tech/neondb?sslmode=require';
  it('crée le compte sur la base collée, sans jamais montrer l’adresse', async () => {
    const demandees: string[] = [];
    const { t, ecran } = terminal(['nimporte quoi', `psql '${ADRESSE}'`, 'oui', 'site@exemple.test', 'secret-tres-long', 'secret-tres-long']);
    await creerCompteDuSite(ouvrir(demandees), t);
    expect(demandees).toEqual([ADRESSE]);
    expect(ecran.join('')).toMatch(/Ce n’est pas une adresse.*Base trouvée\. Produits : 0, commandes : 0.*Compte créé/s);
    expect(ecran.join('')).not.toMatch(/motsecret|neon\.tech|secret-tres/);
    expect((await entrer('secret-tres-long', 'site@exemple.test')).statut).toBe(200);
  });
  it('ne fait rien sans « oui », ni sur une base sans tables', async () => {
    const avant = await m.base.adminUser.count();
    const non = terminal([ADRESSE, 'non']);
    await creerCompteDuSite(ouvrir([]), non.t);
    expect(non.ecran.join('')).toContain('Rien n’a changé.');
    const vide = terminal([ADRESSE]);
    await creerCompteDuSite(ouvrir([], inject('serveurPg')), vide.t);
    expect(vide.ecran.join('')).toContain('Cette base est vide.');
    expect(await m.base.adminUser.count()).toBe(avant);
  });
});
