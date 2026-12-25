import { useEffect, useState } from 'react';

/**
 * Un morceau du site chargé à part : en avance, dès que la page est posée, et sinon quand on en a besoin.
 * Sans réseau, une avance ratée ne se voit pas. S'il le faut vraiment (`voulu`), l'échec remonte : PageErreur propose de réessayer.
 */
export function useCharge<T>(charger: () => Promise<T>, voulu: boolean): T | null {
  const [etat, setEtat] = useState<{ morceau: T } | { erreur: unknown } | null>(null);
  const pret = etat !== null && 'morceau' in etat;
  useEffect(() => {
    if (pret) return;
    let ici = true;
    charger().then((morceau) => { if (ici) setEtat({ morceau }); }, (erreur: unknown) => { if (ici && voulu) setEtat({ erreur }); });
    return () => { ici = false; };
  }, [charger, voulu, pret]);
  if (etat && 'erreur' in etat) throw etat.erreur;
  return etat && 'morceau' in etat ? etat.morceau : null;
}
