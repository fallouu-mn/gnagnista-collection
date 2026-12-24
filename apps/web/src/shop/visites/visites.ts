import type { ActionVisite, EnvoiEvenements } from '@gnagnista/shared';
import { create } from 'zustand';
import { boutique } from '../../donnees/boutique';
import { memoire } from '../outils';

const ID = 'gc-visiteuse';
const REFUS = 'gc-suivi';
/** Les limites du contrat. */
const MAX_ENVOI = 50;
const MAX_DETAIL = 120;
/** Au plus tard, si la page reste ouverte. */
const ATTENTE = 15_000;

type Evenement = EnvoiEvenements['evenements'][number];

export const useSuivi = create<{ refuse: boolean }>(() => ({ refuse: memoire.lire(REFUS) === 'non' }));

/** D'où vient la cliente : le lien partagé (?src=tiktok), le site d'avant, sinon l'app qui affiche la page. Jamais l'adresse complète. */
export function provenanceDe(recherche: string, avant: string, ici: string, navigateur: string): string | undefined {
  const p = new URLSearchParams(recherche);
  const lien = (p.get('src') ?? p.get('utm_source'))?.trim();
  if (lien) return lien.slice(0, 40);
  const site = URL.canParse(avant) ? new URL(avant).hostname : '';
  if (site && site !== ici) return site.replace(/^www\./, '').slice(0, 40);
  return /tiktok|musical_ly|bytedance/i.test(navigateur) ? 'tiktok' : /snapchat/i.test(navigateur) ? 'snapchat' : /instagram/i.test(navigateur) ? 'instagram' : undefined;
}
// Lue à l'arrivée : l'adresse change ensuite.
const provenance = provenanceDe(location.search, document.referrer, location.hostname, navigator.userAgent);

let identifiant: string | undefined;
/** Un numéro tiré au hasard, sans lien avec la personne. */
function visiteuse(): string {
  identifiant ??= memoire.lire(ID) ?? undefined;
  if (!identifiant || !/^[\da-f]{32}$/.test(identifiant)) {
    identifiant = Array.from(crypto.getRandomValues(new Uint8Array(16)), (o) => o.toString(16).padStart(2, '0')).join('');
    memoire.ecrire(ID, identifiant);
  }
  return identifiant;
}

let file: Evenement[] = [];
let minuterie: ReturnType<typeof setTimeout> | undefined;

export function noter(action: ActionVisite, { produitId, detail }: { produitId?: string; detail?: string } = {}): void {
  if (useSuivi.getState().refuse) return;
  const derniere = file.at(-1);
  const court = detail?.trim().slice(0, MAX_DETAIL) || undefined;
  // La même action deux fois de suite dans la seconde : un seul geste.
  if (derniere?.action === action && derniere.produitId === produitId && derniere.detail === court && Date.now() - Date.parse(derniere.date) < 1000) return;
  file.push({ action, ...(produitId && { produitId }), ...(court && { detail: court }), date: new Date().toISOString() });
  if (file.length >= MAX_ENVOI) envoyer();
  else minuterie ??= setTimeout(envoyer, ATTENTE);
}

let recherche: ReturnType<typeof setTimeout> | undefined;
/** « r », « ro », « robe » : on note la recherche quand la frappe s'arrête. */
export function noterRecherche(texte: string): void {
  clearTimeout(recherche);
  if (texte) recherche = setTimeout(() => noter('RECHERCHE', { detail: texte }), 1500);
}

export function envoyer(): void {
  clearTimeout(minuterie);
  minuterie = undefined;
  if (!file.length || useSuivi.getState().refuse) return;
  // Sans connexion, on garde les dernières actions pour plus tard.
  if (!navigator.onLine) { file = file.slice(-MAX_ENVOI + 1); return; }
  const evenements = file;
  file = [];
  boutique.evenements({ visiteuse: visiteuse(), ...(provenance && { provenance }), evenements });
}

/** Refuser efface aussi le numéro de l'appareil. */
export function choisirSuivi(accepte: boolean): void {
  memoire.ecrire(REFUS, accepte ? null : 'non');
  if (!accepte) {
    file = [];
    clearTimeout(minuterie);
    minuterie = undefined;
    clearTimeout(recherche);
    identifiant = undefined;
    memoire.ecrire(ID, null);
  }
  useSuivi.setState({ refuse: !accepte });
}
