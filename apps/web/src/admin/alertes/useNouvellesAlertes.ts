import type { Alerte } from '@gnagnista/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { toast } from '../../ui';
import { useToasts } from '../../ui/toast';
import { rafraichir, requetes } from '../donnees';
import { destination } from './destination';

/** Le message d'un geste reste jusqu'au bout, avec son « Annuler » : l'alerte passe après lui. */
const occupe = () => {
  const { ouvert } = useToasts.getState();
  return ouvert !== null && ouvert.cle !== 'alerte' && !ouvert.erreur;
};

/** Relit les alertes toutes les 30 secondes. Une nouvelle glisse à l'écran ; celles d'avant l'ouverture attendent sous la cloche. */
export function useNouvellesAlertes(): void {
  const { data } = useQuery(requetes.alertes());
  const cache = useQueryClient();
  const aller = useNavigate();
  const connues = useRef<Set<string>>(null);
  const attente = useRef<Alerte[]>([]);
  const montrer = useCallback(() => {
    if (occupe()) return;
    // Un « Annuler » a pu la rendre fausse : on ne montre que ce qui est encore vrai.
    const vraies = new Set(cache.getQueryData(requetes.alertes().queryKey)?.filter((a) => !a.lue).map((a) => a.id));
    const nouvelles = attente.current.splice(0).filter((a) => vraies.has(a.id));
    const [premiere] = nouvelles;
    if (!premiere) return;
    const vers = nouvelles.length > 1 ? '/admin/alertes' : destination(premiere);
    toast({ cle: 'alerte', texte: nouvelles.length > 1 ? `${nouvelles.length} nouvelles alertes` : premiere.message, action: { texte: 'Voir', faire: () => { void aller(vers); } } });
  }, [aller, cache]);
  useEffect(() => {
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    const arreter = useToasts.subscribe(({ ouvert }) => {
      clearTimeout(minuterie);
      if (!ouvert && attente.current.length) minuterie = setTimeout(montrer, 1000);
    });
    return () => { clearTimeout(minuterie); arreter(); };
  }, [montrer]);

  useEffect(() => {
    if (!data) return;
    const avant = connues.current;
    connues.current = new Set([...(avant ?? []), ...data.map((a) => a.id)]);
    const nouvelles = avant ? data.filter((a) => !a.lue && !avant.has(a.id)) : [];
    if (nouvelles.length === 0) return;
    void rafraichir(cache, ['commandes', 'produits']);
    attente.current.push(...nouvelles);
    montrer();
  }, [data, cache, montrer]);
}
