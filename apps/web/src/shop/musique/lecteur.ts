import { create } from 'zustand';
import { toast } from '../../ui';
import { memoire, secours } from '../outils';

const CLE = 'gc-son';
const FICHIER = '/ambiance.mp3';
const VOLUME = 0.5;
const DOUZE_HEURES = 12 * 3_600_000;

/**
 * `voulue` : la cliente a demandé la musique. `joue` : le lecteur la joue vraiment, lui seul le dit.
 * Voulue sans jouer, elle charge, ou la page est cachée.
 */
export const useMusique = create<{ voulue: boolean; joue: boolean }>(() => ({ voulue: false, joue: false }));

/** « oui » et « non » sont définitifs. « Plus tard » garde l'heure : on repropose après 12 heures. */
export function aProposer(choix: string | null, maintenant: number): boolean {
  if (choix === 'oui' || choix === 'non') return false;
  const quand = Number(choix ?? NaN);
  return !(maintenant - quand < DOUZE_HEURES);
}
export const lireChoix = () => memoire.lire(CLE);
export const garderChoix = (choix: 'oui' | 'non' | 'tard') => memoire.ecrire(CLE, choix === 'tard' ? String(Date.now()) : choix);

let son: HTMLAudioElement | null = null;
let minuterie: ReturnType<typeof setInterval> | undefined;
let essai = 0;
/** C'est nous qui l'avons arrêtée, pas le téléphone. */
let tue = false;

/** Un départ en douceur, en 0,7 seconde. L'iPhone ne laisse pas un site changer le volume : le nombre de pas est donc compté, jamais relu sur le lecteur. */
function monter(s: HTMLAudioElement): void {
  const PAS = 17;
  let n = 0;
  clearInterval(minuterie);
  minuterie = setInterval(() => {
    s.volume = (VOLUME * ++n) / PAS;
    if (n === PAS) clearInterval(minuterie);
  }, 40);
}

function creer(): HTMLAudioElement {
  const s = new Audio(FICHIER);
  s.loop = true;
  s.addEventListener('playing', () => {
    // Relancée depuis l'écran verrouillé : hors du site, elle se tait.
    if (document.hidden) s.pause();
    else useMusique.setState({ voulue: true, joue: true });
  });
  // Le réseau tarde : plus de son, elle recharge.
  s.addEventListener('waiting', () => useMusique.setState({ joue: false }));
  s.addEventListener('pause', () => {
    // Un appel, des écouteurs retirés : le téléphone l'a coupée. Le prochain toucher la relance. Page cachée, elle reprendra au retour.
    if (s === son && s.paused) useMusique.setState(tue || document.hidden ? { joue: false } : { voulue: false, joue: false });
  });
  return s;
}

/** Seulement après un toucher : c'est là que le fichier se charge. */
export function jouer(): void {
  const s = (son ??= creer());
  const numero = ++essai;
  tue = false;
  useMusique.setState({ voulue: true });
  if (s.paused) s.volume = 0;
  s.play().then(() => { if (numero === essai) monter(s); }, (e: unknown) => {
    // Coupée avant d'avoir commencé (page cachée, autre toucher) : ce n'est pas une panne.
    if (numero !== essai || !useMusique.getState().voulue || (e instanceof DOMException && e.name === 'AbortError')) return;
    // Cloudinary ne répond pas : le fichier du site, sur le même lecteur, car l'iPhone n'accepte que celui que la cliente a touché.
    if (s.getAttribute('src') === FICHIER) { s.src = secours(FICHIER)!; jouer(); return; }
    // Le prochain essai recharge le fichier.
    son = null;
    useMusique.setState({ voulue: false, joue: false });
    toast({ texte: 'La musique ne se lance pas', detail: 'Vérifiez votre connexion, puis réessayez.' });
  });
}

/** Silence tout de suite. Jamais par une baisse de volume : l'iPhone l'ignore, et la musique ne s'arrêterait pas. */
function taire(): void {
  essai++;
  tue = true;
  clearInterval(minuterie);
  son?.pause();
  useMusique.setState({ joue: false });
}

export function couper(): void {
  useMusique.setState({ voulue: false });
  taire();
}

/** Une vidéo joue avec son propre son : la musique lui laisse la place. */
let cedee = false;
export function ceder(): void {
  if (cedee || !useMusique.getState().voulue) return;
  cedee = true;
  taire();
}
/** La vidéo est fermée : la musique revient, seulement si elle jouait avant. */
export function reprendre(): void {
  if (!cedee) return;
  cedee = false;
  if (useMusique.getState().voulue && !document.hidden) jouer();
}

/** Page cachée (WhatsApp, Wave, écran verrouillé) ou quittée : silence. Au retour, elle reprend si la cliente ne l'avait pas coupée. */
export function suivrePage(): () => void {
  const change = () => { if (document.hidden) taire(); else if (useMusique.getState().voulue && !cedee) jouer(); };
  document.addEventListener('visibilitychange', change);
  addEventListener('pagehide', taire);
  return () => {
    document.removeEventListener('visibilitychange', change);
    removeEventListener('pagehide', taire);
    // On quitte la boutique, pour l'espace vendeuse par exemple.
    couper();
  };
}
