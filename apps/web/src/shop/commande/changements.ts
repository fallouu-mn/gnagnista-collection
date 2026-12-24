import { fcfa, type PanierCorrige } from '@gnagnista/shared';
import type { LigneComplete } from '../panier/lignes';

/** Les prix qui ont bougé, à écrire sous chaque article. Le stock, lui, se lit sur la ligne. */
export function notesDePrix(vues: Pick<LigneComplete, 'varianteId' | 'prixUnitaire'>[], corrige: PanierCorrige): Record<string, string> {
  return Object.fromEntries(corrige.lignes.flatMap((l) => {
    const avant = vues.find((v) => v.varianteId === l.varianteId)?.prixUnitaire;
    return avant !== undefined && avant !== l.prixUnitaire ? [[l.varianteId, `Nouveau prix : ${fcfa(l.prixUnitaire)}, au lieu de ${fcfa(avant)}`]] : [];
  }));
}

/** Découpe « *gras* » comme WhatsApp l'affiche. */
export function morceaux(message: string): { texte: string; gras: boolean }[] {
  return message.split(/(\*[^*\n]+\*)/).filter(Boolean).map((t) => (/^\*.+\*$/.test(t) ? { texte: t.slice(1, -1), gras: true } : { texte: t, gras: false }));
}

export const messageDuLien = (whatsappUrl: string): string => new URL(whatsappUrl).searchParams.get('text') ?? '';
