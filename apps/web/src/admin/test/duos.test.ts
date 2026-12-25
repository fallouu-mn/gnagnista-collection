import { produitsExemple } from '@gnagnista/shared/exemples';
import { describe, expect, it } from 'vitest';
import { placer, relever } from '../../ui';
import { etatCourt, raisonsCachees } from '../reglages/duos';

describe('duos cachés', () => {
  const avec = (changer: (p: ReturnType<typeof produitsExemple>) => void) => { const l = produitsExemple(); changer(l); return l; };
  const dire = (changer: (p: ReturnType<typeof produitsExemple>) => void, photo: string | null = null) => raisonsCachees(['ex-rouge', 'ex-marine'], photo, avec(changer)).join(' | ').replace(/\u00a0/g, ' ');
  it('explique chaque cas avec le nom de l’article', () => {
    expect(dire(() => {})).toBe('');
    expect(dire((p) => p[0]!.variantes.forEach((v) => { v.stock = 0; }), 'photo')).toBe('« Ensemble Sira rouge » est « Sold out ». Le duo reviendra tout seul quand vous remettrez du stock.');
    expect(dire((p) => { p[0]!.statut = 'MASQUE'; p[2]!.statut = 'BROUILLON'; })).toMatch(/rouge » est masqué.* \| « Ensemble Sira marine » n’est pas encore publié/);
    expect(dire((p) => { p[2]!.statut = 'ARCHIVE'; })).toContain('est à la corbeille');
    expect(dire((p) => { p.splice(0, 1); })).toBe('Un de ses articles a été supprimé. Choisissez-en un autre.');
    expect(dire((p) => { p[0]!.medias = []; })).toContain('n’a pas de photo');
    expect(raisonsCachees(['', ''], null, [])).toEqual([]);
  });
  it('marque dans la liste ce qui ne se vend pas', () => {
    expect(avec((p) => { p[0]!.statut = 'MASQUE'; p[1]!.variantes = []; }).slice(0, 3).map(etatCourt)).toEqual([' (masqué)', ' (Sold out)', '']);
  });
});

describe('un point sur la photo', () => {
  /** Lit le style comme le navigateur, pour un cadre donné. */
  const enPixels = (texte: string, l: number, h: number) => {
    const [, min, milieu, max] = /^clamp\(([^,]+), (.+), ([^,]+)\)$/.exec(texte)!;
    const js = (t: string) => Number(new Function(`return ${t.replace(/([\d.]+)cqw/g, (_, n) => `(${n}*${l / 100})`).replace(/([\d.]+)cqh/g, (_, n) => `(${n}*${h / 100})`).replace('max(', 'Math.max(')}`)());
    return Math.min(js(max!), Math.max(js(min!), js(milieu!)));
  };
  it('se relève là où il a été posé, pour une photo en hauteur ou en largeur', () => {
    for (const [l, h, ratio] of [[340, 380, 0.75], [340, 380, 1.5], [670, 736, 0.75], [1000, 820, 0.85], [450, 820, 1.3]] as const) {
      const p = relever(l * 0.3, h * 0.45, { width: l, height: h }, ratio);
      const { left, top } = placer(p, ratio);
      expect(Math.abs(enPixels(left, l, h) - l * 0.3)).toBeLessThan(1);
      expect(Math.abs(enPixels(top, l, h) - h * 0.45)).toBeLessThan(1);
    }
  });
  it('ne sort jamais du cadre', () => {
    const p = relever(-50, 9999, { width: 300, height: 300 }, 1);
    expect([p.x, p.y]).toEqual([13, 87]);
    // Une photo très large, coupée sur les côtés : un point du bord reste visible.
    expect(enPixels(placer({ x: 2, y: 50 }, 2).left, 300, 300)).toBeCloseTo(39);
  });
});
