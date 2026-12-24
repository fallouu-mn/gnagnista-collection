import type { Statistiques } from '@gnagnista/shared';
import { ecart } from './textes';

export function Ecart({ s }: { s: Pick<Statistiques, 'visiteuses' | 'precedentes' | 'jours'> }) {
  const texte = ecart(s.visiteuses, s.precedentes, s.jours);
  return texte && <span className="mt-1.5 block text-note">{texte}</span>;
}
