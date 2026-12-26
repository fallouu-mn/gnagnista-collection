import { describe, expect, it } from 'vitest';
import { articlePrincipal, lienWhatsApp, messageVideo, ModifVideoSchema, reductionVideo, refusDuree, refusPoids } from '../src';

describe('durée d’une vidéo', () => {
  it('accepte jusqu’à 31 secondes, car les téléphones arrondissent', () => {
    for (const duree of [0.5, 20.246, 30, 30.9, 31]) expect(refusDuree(duree)).toBeNull();
  });
  it('dit la durée, et en combien de parties couper', () => {
    expect(refusDuree(48.2)).toBe('Votre vidéo dure 48 secondes. Le maximum est 30. Coupez-la en deux dans votre galerie, puis ajoutez les deux parties.');
    expect(refusDuree(49.067)).toContain('dure 49 secondes');
    expect(refusDuree(60.3)).toContain('Coupez-la en deux');
    expect(refusDuree(61)).toContain('Coupez-la en trois dans votre galerie, puis ajoutez les trois parties.');
    expect(refusDuree(90)).toContain('en trois');
    expect(refusDuree(91)).toContain('en quatre');
    expect(refusDuree(120)).toContain('en quatre');
  });
  it('ne dit jamais « 31 » dans un refus, et ne demande pas de couper en cinq', () => {
    expect(refusDuree(31.2)).toContain('dure 32 secondes');
    expect(refusDuree(200)).toBe('Votre vidéo dure 200 secondes. Le maximum est 30. Dans votre galerie, gardez le plus beau moment, puis ajoutez-le.');
  });
});

it('le poids s’arrête à 100 Mo, avec quoi faire', () => {
  expect(refusPoids(100 * 1024 * 1024)).toBeNull();
  expect(refusPoids(140 * 1024 * 1024)).toMatch(/^Votre vidéo pèse 140 Mo\. Le maximum est 100\. .*1080p/);
});

describe('promo d’une vidéo', () => {
  const p = (pourcentage: number, stockTotal = 3) => ({ pourcentage, stockTotal });
  it('montre la plus forte réduction', () => { expect(reductionVideo([p(10), p(30), p(0)])).toBe(30); });
  it('un article épuisé ne compte pas', () => {
    expect(reductionVideo([p(50, 0), p(20)])).toBe(20);
    expect(reductionVideo([p(50, 0)])).toBe(0);
    expect(reductionVideo([])).toBe(0);
  });
  it('ouvre le premier article qui se vend encore', () => {
    const [fini, reste] = [p(0, 0), p(0, 1)];
    expect(articlePrincipal([fini, reste])).toBe(reste);
    expect(articlePrincipal([fini])).toBe(fini);
    expect(articlePrincipal([])).toBeUndefined();
  });
});

it('trois articles au plus, tous différents', () => {
  expect(ModifVideoSchema.safeParse({ articles: ['a', 'b', 'c'] }).success).toBe(true);
  expect(ModifVideoSchema.safeParse({ articles: [] }).success).toBe(true);
  expect(ModifVideoSchema.safeParse({ articles: ['a', 'b', 'c', 'd'] }).success).toBe(false);
  expect(ModifVideoSchema.safeParse({ articles: ['a', 'a'] }).success).toBe(false);
});

it('le message WhatsApp d’une vidéo sans article porte son lien', () => {
  const url = 'https://boutique.test/video/abc';
  expect(messageVideo({ titre: '', url })).toBe(`Bonjour Gnagnista Collection, j’ai vu cette vidéo sur votre site.\n${url}\n\nCet article est-il disponible ?`);
  expect(messageVideo({ titre: 'Robe *Awa*', url })).toContain('sur votre site : *Robe Awa*.');
  expect(lienWhatsApp('221783655983', messageVideo({ titre: '', url }))).toMatch(/^https:\/\/wa\.me\/221783655983\?text=Bonjour/);
});
