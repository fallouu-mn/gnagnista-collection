import { REGLAGES_EXEMPLE as r } from '@gnagnista/shared/exemples';
import { describe, expect, it } from 'vitest';
import { refusVideo } from '../medias/video';
import { avantDe, lireReglages, saisieDe, versNumero } from '../reglages/modele';

describe('réglages', () => {
  it('n’envoie rien si rien ne change', () => {
    expect(lireReglages(saisieDe(r), r)).toEqual({ modif: {}, protege: false });
  });
  it('demande le mot de passe seulement pour WhatsApp et le paiement', () => {
    expect(lireReglages({ ...saisieDe(r), seuilStock: 3, tiktok: '' }, r)).toEqual({ modif: { seuilStock: 3, tiktok: null }, protege: false });
    const lu = lireReglages({ ...saisieDe(r), numeroPaiement: '77 123 45 67' }, r);
    expect(lu).toEqual({ modif: { numeroPaiement: '221771234567' }, protege: true });
    expect(avantDe({ numeroPaiement: '221771234567' }, r)).toEqual({ numeroPaiement: '221783655983' });
    expect(lireReglages({ ...saisieDe(r), lienWave: ' https://pay.wave.com/m/M_abc ' }, r)).toEqual({ modif: { lienWave: 'https://pay.wave.com/m/M_abc' }, protege: true });
  });
  it('refuse un faux lien Wave', () => {
    for (const lienWave of ['https://pay.wave.com.arnaque.sn/m/x', 'http://pay.wave.com/m/x', 'https://wave.com/pay/x', 'pay.wave.com/m/x']) {
      expect(lireReglages({ ...saisieDe(r), lienWave }, r)).toEqual({ erreurs: { lienWave: 'Le lien Wave doit commencer par https://pay.wave.com/m/' } });
    }
  });
  it('comprend les numéros écrits de plusieurs façons', () => {
    expect(['78 365 59 83', '+221 78 365 59 83', '00221783655983'].map(versNumero)).toEqual(Array(3).fill('221783655983'));
    expect(versNumero('+33 6 12 34 56 78')).toBe('33612345678');
    expect(lireReglages({ ...saisieDe(r), numeroWhatsapp: '78 365 59' }, r)).toEqual({ erreurs: { numeroWhatsapp: expect.stringContaining('Vérifiez le numéro') as string } });
    expect(lireReglages({ ...saisieDe(r), numeroWhatsapp: '+221 78 365 59' }, r)).toHaveProperty('erreurs.numeroWhatsapp');
  });
  it('complète l’adresse des réseaux', () => {
    expect(lireReglages({ ...saisieDe(r), tiktok: 'www.tiktok.com/@gnagnista' }, r)).toEqual({ modif: { tiktok: 'https://www.tiktok.com/@gnagnista' }, protege: false });
    expect(lireReglages({ ...saisieDe(r), tiktok: 'ma page' }, r)).toHaveProperty('erreurs.tiktok', 'Collez l’adresse complète de votre page, qui commence par https://');
  });
  it('explique pourquoi une vidéo est refusée', () => {
    expect(refusVideo({ duree: 8, poids: 3e6 })).toBeNull();
    expect(refusVideo({ duree: 42, poids: 3e6 })).toContain('42 secondes');
    expect(refusVideo({ duree: 8, poids: 90 * 1024 * 1024 })).toContain('90 Mo');
  });
});
