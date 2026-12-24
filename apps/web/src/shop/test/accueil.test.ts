import { CATEGORIES_EXEMPLE, produitsExemple, versDetail } from '@gnagnista/shared/exemples';
import { describe, expect, it } from 'vitest';
import { duosDe } from '../accueil/duos';
import { premiereFin, reste } from '../accueil/rebours';
import { DEBUT, deuxLignes, type Ecriture, lettreSuivante } from '../accueil/titre';
import { depuisQuand, phrases } from '../apropos/textesApropos';

describe('le titre qui s’écrit', () => {
  it('coupe chaque phrase en deux lignes proches', () => {
    expect(deuxLignes('Gnagnista Collection')).toEqual(['Gnagnista', 'Collection']);
    expect(deuxLignes('Entrez, on vous habille')).toEqual(['Entrez, on', 'vous habille']);
    expect(deuxLignes('Bienvenue')).toEqual(['Bienvenue']);
    expect(deuxLignes('')).toEqual(['']);
  });
  it('écrit, efface, puis passe à la suivante', () => {
    let e: Ecriture = DEBUT;
    const avancer = (n: number) => { for (let i = 0; i < n; i++) e = lettreSuivante(e, ['Un do', 'Trois'], 0); };
    avancer(4);
    expect(e).toEqual({ phrase: 0, lettres: 4, sens: -1, attente: 2600 });
    avancer(4);
    expect(e).toEqual({ phrase: 1, lettres: 0, sens: 1, attente: 350 });
    avancer(10);
    expect(e.phrase).toBe(0);
  });
  it('laisse une phrase seule écrite', () => {
    const fini = { phrase: 0, lettres: 3, sens: -1, attente: 2600 } as const;
    expect(lettreSuivante(fini, ['Oui'])).toBe(fini);
  });
});

describe('à porter à deux', () => {
  const fiches = (changer: (p: ReturnType<typeof produitsExemple>) => void = () => {}) => {
    const produits = produitsExemple();
    changer(produits);
    return produits.map((p) => versDetail(p, produits, CATEGORIES_EXEMPLE, 2));
  };
  const noms = (f = fiches()) => duosDe(f).map((d) => d.map((p) => p.slug));
  it('prend les articles reliés, chacun une seule fois', () => {
    expect(noms()).toEqual([['ensemble-sira-rouge', 'ensemble-sira-marine'], ['ensemble-mame-jaune', 'ensemble-mame-cacao']]);
  });
  it('laisse de côté un article épuisé, et ne montre rien sans lien', () => {
    expect(noms(fiches((p) => p[2]!.variantes.forEach((v) => { v.stock = 0; })))[0]).toEqual(['ensemble-sira-rouge', 'ensemble-mame-jaune']);
    expect(noms(fiches((p) => p.forEach((x) => { x.lies = []; })))).toEqual([]);
    expect(noms([])).toEqual([]);
  });
});

describe('le compte à rebours', () => {
  const t = Date.parse('2026-12-24T12:00:00Z');
  it('suit la première vraie date', () => {
    expect(premiereFin([{ promoFin: null }], t)).toBeNull();
    expect(premiereFin([{ promoFin: '2026-12-20T00:00:00Z' }], t)).toBeNull();
    expect(premiereFin([{ promoFin: '2026-12-26T00:00:00Z' }, { promoFin: '2026-12-25T00:00:00Z' }], t)).toEqual({ fin: Date.parse('2026-12-25T00:00:00Z'), seule: false });
    expect(premiereFin([{ promoFin: '2026-12-25T00:00:00Z' }, { promoFin: null }], t)?.seule).toBe(false);
    expect(premiereFin([{ promoFin: '2026-12-25T00:00:00Z' }], t)?.seule).toBe(true);
  });
  it('compte en jours, heures et minutes, sans passer sous zéro', () => {
    expect(reste(t + ((2 * 24 + 3) * 60 + 4) * 60_000 + 59_000, t)).toEqual({ jours: 2, heures: 3, minutes: 4 });
    expect(reste(t - 1, t)).toEqual({ jours: 0, heures: 0, minutes: 0 });
  });
});

describe('à propos', () => {
  const le = (jour: string) => new Date(`${jour}T12:00:00`);
  it('calcule la durée depuis le lancement', () => {
    expect(depuisQuand('2026-12', le('2026-12-24'))).toBe('Décembre 2026, tout juste lancée');
    expect(depuisQuand('2026-12', le('2027-03-02'))).toBe('Décembre 2026, 3 mois déjà');
    expect(depuisQuand('2026-12', le('2027-12-02'))).toBe('Décembre 2026, 1 an déjà');
    expect(depuisQuand('2026-12', le('2029-01-02'))).toBe('Décembre 2026, 2 ans déjà');
    expect(depuisQuand('2026-12', le('2026-11-02'))).toBe('Décembre 2026');
    expect(depuisQuand('2026', le('2027-11-02'))).toBe('2026');
    expect(depuisQuand('', le('2027-11-02'))).toBe('');
  });
  it('met la première phrase en titre', () => {
    expect(phrases('La mode est ma passion. Elle m’a menée.\nPuis la suite.')).toEqual({ premiere: 'La mode est ma passion.', suite: ['Elle m’a menée.', 'Puis la suite.'] });
    expect(phrases('Une seule')).toEqual({ premiere: 'Une seule', suite: [] });
  });
});
