import { fcfa } from '@gnagnista/shared';
import type { LigneComplete, PanierLu } from '../panier/lignes';

/** À écrire sous un article dont le prix a bougé. Le stock, lui, se lit sur la ligne. */
export const noteDePrix = (l: Pick<LigneComplete, 'prixUnitaire' | 'prixVu'>): string | undefined =>
  (l.prixUnitaire === l.prixVu ? undefined : `Nouveau prix : ${fcfa(l.prixUnitaire)}, au lieu de ${fcfa(l.prixVu)}`);

type Lu = Pick<PanierLu, 'disparues'> & { lignes: Pick<LigneComplete, 'varianteId' | 'prixUnitaire' | 'prixVu' | 'quantite' | 'voulue'>[] };

/** Ce qui a changé depuis que la cliente a rempli son panier, en une phrase. null : rien. */
export function changements({ lignes, disparues }: Lu): string | null {
  const phrases = [
    lignes.some((l) => l.prixUnitaire !== l.prixVu) && 'Un prix a changé.',
    lignes.some((l) => l.quantite < l.voulue) && 'Il reste moins de pièces.',
    disparues.length > 0 && 'Un article n’est plus en vente.',
  ].filter(Boolean);
  return phrases.length ? phrases.join(' ') : null;
}

/** Ce que la cliente a sous les yeux. S'il bouge pendant qu'elle écrit ses infos, elle repasse par son panier avant de commander. */
export const empreinte = ({ lignes, disparues }: Lu): string => JSON.stringify([lignes.map((l) => [l.varianteId, l.prixUnitaire, l.quantite]), disparues.map((l) => l.varianteId)]);

/** Découpe « *gras* » comme WhatsApp l'affiche. */
export function morceaux(message: string): { texte: string; gras: boolean }[] {
  return message.split(/(\*[^*\n]+\*)/).filter(Boolean).map((t) => (/^\*.+\*$/.test(t) ? { texte: t.slice(1, -1), gras: true } : { texte: t, gras: false }));
}

export const messageDuLien = (whatsappUrl: string): string => new URL(whatsappUrl).searchParams.get('text') ?? '';
