import type { Reglages } from '@gnagnista/shared';
import { numeroAffiche } from '../outils';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** « 2026-12 » devient « Décembre 2026, tout juste lancée ». La durée se calcule seule. */
export function depuisQuand(lancement: string, maintenant = new Date()): string {
  const [, annee, mois] = /^(\d{4})(?:-(\d{2}))?$/.exec(lancement.trim()) ?? [];
  if (!annee) return '';
  const m = Number(mois);
  if (!(m >= 1 && m <= 12)) return annee;
  const n = (maintenant.getFullYear() - Number(annee)) * 12 + maintenant.getMonth() + 1 - m;
  const duree = n >= 24 ? `${Math.floor(n / 12)} ans déjà` : n >= 12 ? '1 an déjà' : n > 0 ? `${n} mois déjà` : n === 0 ? 'tout juste lancée' : '';
  const nom = MOIS[m - 1]!;
  return `${nom[0]!.toUpperCase()}${nom.slice(1)} ${annee}${duree && `, ${duree}`}`;
}

export const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const minuscule = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** La première phrase de son histoire, en titre, puis le reste. */
export function phrases(histoire: string): { premiere: string; suite: string[] } {
  const texte = histoire.trim();
  const fin = texte.search(/[.!?](?=\s)/) + 1;
  const premiere = fin > 0 ? texte.slice(0, fin) : texte;
  return { premiere, suite: texte.slice(premiere.length).trim().split(/\n+/).filter(Boolean) };
}

type Fait = readonly [nom: string, valeur: string];
/** Une information vide reste cachée. */
const remplis = (faits: Fait[]) => faits.filter(([, valeur]) => valeur.trim());

export const faitsAccueil = ({ apropos: a }: Reglages) => remplis([
  ['Basée à', a.ville], ['Livraison', a.delai], ['Prix de la livraison', a.fraisLivraison], ['Venir sur place', a.retrait],
]);
export const faitsParcours = ({ apropos: a }: Reglages, maintenant?: Date) => remplis([
  ['Marque lancée en', depuisQuand(a.lancement, maintenant)], ['Titre', a.titre],
  ['Mannequin', majuscule(a.activite.replace(/^Mannequin (?=.)/, ''))], ['Diplôme', a.diplome],
]);
export const faitsPratiques = ({ apropos: a, whatsapp }: Reglages) => remplis([
  ['Basée à', a.ville], ['Livraison', a.delai], ['Zones livrées', a.zones], ['Prix de la livraison', a.fraisLivraison], ['Venir sur place', a.retrait],
  ['Paiement', 'Wave, Orange Money, ou à convenir'], ['WhatsApp', numeroAffiche(whatsapp)], ['Échanges', a.echanges], ['On vous répond', a.horaires],
]);
