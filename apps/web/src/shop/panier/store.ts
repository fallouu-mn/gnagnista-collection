import { create } from 'zustand';

/** Le tiroir est-il ouvert ? Rien à garder sur l'appareil. */
export const useTiroir = create<{ ouvert: boolean }>(() => ({ ouvert: false }));
export const ouvrirPanier = (): void => useTiroir.setState({ ouvert: true });
export const fermerPanier = (): void => useTiroir.setState({ ouvert: false });
