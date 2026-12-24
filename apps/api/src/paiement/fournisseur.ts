/** Un service qui fabrique un lien de paiement pour une commande précise. Wave n'en a pas besoin : son lien est dans les réglages. */
export interface FournisseurLien {
  /** Adresse https à ouvrir, ou null si le compte n'est pas prêt. `signal` coupe l'appel quand le délai est passé. */
  creerLien(demande: { reference: string; montant: number }, signal: AbortSignal): Promise<string | null>;
}

export const DELAI_LIEN = 4000;

/** Ne fait jamais échouer une commande : refus, lenteur ou réponse bizarre donnent null, donc le mode manuel. */
export async function demanderLien(f: FournisseurLien, demande: { reference: string; montant: number }, delai = DELAI_LIEN): Promise<string | null> {
  const signal = AbortSignal.timeout(delai);
  const tropTard = new Promise<null>((ok) => signal.addEventListener('abort', () => ok(null), { once: true }));
  try {
    const lien = await Promise.race([f.creerLien(demande, signal), tropTard]);
    return lien && new URL(lien).protocol === 'https:' ? lien : null;
  } catch {
    return null;
  }
}
