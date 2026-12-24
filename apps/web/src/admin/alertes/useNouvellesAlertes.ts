import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { toast } from '../../ui';
import { rafraichir, requetes } from '../donnees';
import { destination } from './destination';

/** Relit les alertes toutes les 30 secondes. Une nouvelle glisse à l'écran ; celles d'avant l'ouverture attendent sous la cloche. */
export function useNouvellesAlertes(): void {
  const { data } = useQuery(requetes.alertes());
  const cache = useQueryClient();
  const aller = useNavigate();
  const connues = useRef<Set<string>>(null);
  useEffect(() => {
    if (!data) return;
    const avant = connues.current;
    connues.current = new Set([...(avant ?? []), ...data.map((a) => a.id)]);
    const nouvelles = avant ? data.filter((a) => !a.lue && !avant.has(a.id)) : [];
    const [premiere] = nouvelles;
    if (!premiere) return;
    void rafraichir(cache, ['commandes', 'produits']);
    const vers = nouvelles.length > 1 ? '/admin/alertes' : destination(premiere);
    toast({ cle: 'alerte', texte: nouvelles.length > 1 ? `${nouvelles.length} nouvelles alertes` : premiere.message, action: { texte: 'Voir', faire: () => { void aller(vers); } } });
  }, [data, cache, aller]);
}
