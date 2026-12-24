/** Mémoire de l'appareil. En navigation privée ou si elle est pleine, l'admin marche quand même. */
export const memoire = {
  lire<T>(cle: string): T | null {
    try {
      return JSON.parse(localStorage.getItem(cle) ?? 'null') as T | null;
    } catch {
      return null;
    }
  },
  /** Faux si l'appareil a refusé. */
  ecrire(cle: string, valeur: unknown): boolean {
    try {
      localStorage.setItem(cle, JSON.stringify(valeur));
      return true;
    } catch {
      return false;
    }
  },
  effacer(cle: string): void {
    try { localStorage.removeItem(cle); } catch { /* rien à effacer */ }
  },
};
