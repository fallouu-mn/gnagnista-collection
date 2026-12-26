import { describe, expect, it } from 'vitest';
import { articlesDesVideos, VIDEOS_DEPART, videosMontrees } from '../src/accueil';
import { ACCUEIL_EXEMPLE } from '../src/exemples';

const liens = (v: { lien: string | null }[]) => v.map((x) => x.lien);
const video = (lien: string | null) => ({ id: 'gnagnista/v', affiche: 'gnagnista/a', lien });

describe('vidéos d’ouverture', () => {
  it('montre les trois vidéos du site, dans l’ordre, tant que la vendeuse n’en a pas', () => {
    expect(videosMontrees([], () => true)).toEqual(VIDEOS_DEPART);
    expect(VIDEOS_DEPART.map((v) => [v.id, v.affiche])).toEqual([1, 2, 3].map((n) => [`/videos/v${n}.mp4`, `/photos/p${n}.jpg`]));
    // Les mêmes que sur la version de test.
    expect(ACCUEIL_EXEMPLE.videos).toEqual(VIDEOS_DEPART);
  });
  it('mène à la boutique si l’article n’existe pas', () => {
    expect(liens(videosMontrees([], () => false))).toEqual(['/boutique', '/boutique', '/boutique']);
    expect(liens(videosMontrees([], (s) => s === 'ensemble-sira-rouge'))).toEqual(['/boutique', '/produit/ensemble-sira-rouge', '/boutique']);
  });
  it('laisse la place à la première vidéo de la vendeuse, et respecte son choix de lien', () => {
    expect(videosMontrees([video(null)], () => false)).toEqual([video(null)]);
    expect(liens(videosMontrees([video('/boutique?categorie=robes'), video('/produit/partie')], () => false))).toEqual(['/boutique?categorie=robes', '/boutique']);
  });
  it('dit quels articles vérifier', () => {
    expect(articlesDesVideos([])).toEqual(['robe-awa-leopard', 'ensemble-sira-rouge', 'ensemble-mame-jaune']);
    expect(articlesDesVideos([video(null), video('/boutique'), video('/produit/robe')])).toEqual(['robe']);
  });
});
