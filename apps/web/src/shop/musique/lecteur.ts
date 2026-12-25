import { create } from 'zustand';
import { toast } from '../../ui';
import { memoire, secours } from '../outils';

const CLE = 'gc-son';
const FICHIER = '/ambiance.mp3';
const VOLUME = 0.5;
const DOUZE_HEURES = 12 * 3_600_000;

export const useMusique = create<{ joue: boolean }>(() => ({ joue: false }));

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

/** Monte ou baisse le volume en douceur. */
function fondu(son: HTMLAudioElement, cible: number, fini?: () => void): void {
  clearInterval(minuterie);
  minuterie = setInterval(() => {
    const ecart = cible - son.volume;
    if (Math.abs(ecart) >= 0.04) { son.volume += Math.sign(ecart) * 0.03; return; }
    son.volume = cible;
    clearInterval(minuterie);
    fini?.();
  }, 40);
}

/** Seulement après un toucher : c'est là que le fichier se charge. */
export function jouer(): void {
  if (!son) {
    son = new Audio(FICHIER);
    son.loop = true;
    son.volume = 0;
  }
  const s = son;
  useMusique.setState({ joue: true });
  s.play().then(() => { if (useMusique.getState().joue) fondu(s, VOLUME); }, (e: unknown) => {
    // Coupée avant d'avoir commencé (page cachée, second toucher) : ce n'est pas une panne.
    if (!useMusique.getState().joue || (e instanceof DOMException && e.name === 'AbortError')) return;
    // Cloudinary ne répond pas : le fichier du site, sur le même lecteur, car l'iPhone n'accepte que celui que la cliente a touché.
    if (s.getAttribute('src') === FICHIER) { s.src = secours(FICHIER)!; jouer(); return; }
    useMusique.setState({ joue: false });
    // Le prochain essai recharge le fichier.
    son = null;
    toast({ texte: 'La musique ne se lance pas', detail: 'Vérifiez votre connexion, puis réessayez.' });
  });
}

export function couper(): void {
  useMusique.setState({ joue: false });
  if (son) { const s = son; fondu(s, 0, () => s.pause()); }
}

/** Page cachée (WhatsApp, Wave, écran éteint) : silence tout de suite. Au retour, elle reprend. */
export function suivrePage(): () => void {
  const change = () => {
    if (!son || !useMusique.getState().joue) return;
    if (document.hidden) { clearInterval(minuterie); son.pause(); }
    else jouer();
  };
  document.addEventListener('visibilitychange', change);
  return () => {
    document.removeEventListener('visibilitychange', change);
    // On quitte la boutique, pour l'espace vendeuse par exemple.
    clearInterval(minuterie);
    son?.pause();
    useMusique.setState({ joue: false });
  };
}
