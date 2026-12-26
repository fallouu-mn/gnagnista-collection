import { type Query, type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { boutique } from '../../donnees/boutique';
import { ErreurAffichable } from '../../donnees/transport';
import { surChangement } from '../../donnees/version';
import { garderLaPlace } from './garderLaPlace';

/** Avec la relecture qui suit, un changement se voit en moins de 20 s. */
const RYTHME = 15_000;
/** Plusieurs réponses annoncent souvent le même changement : une seule relecture. */
const REGROUPE = 50;
const BOUTIQUE = ['boutique'];

/** La dernière lecture a échoué : elle reprend au retour du réseau. Un article disparu, lui, ne se redemande pas. */
const aReprendre = ({ state: { isInvalidated, data, error } }: Query) => (isInvalidated || data === undefined)
  && !(error instanceof ErreurAffichable && error.statut >= 400 && error.statut < 500);

async function relire(cache: QueryClient): Promise<void> {
  const lacher = garderLaPlace();
  // Ce qui n'a pas changé garde sa place en mémoire : React n'y touche pas, les vidéos et la saisie continuent.
  await cache.invalidateQueries({ queryKey: BOUTIQUE });
  lacher();
}

/** Ce que la vendeuse change arrive seul sur la page ouverte. On demande un petit numéro, et le reste seulement s'il a bougé. */
export function useDirect(page: string): void {
  const cache = useQueryClient();
  const demander = useRef(() => {});

  useEffect(() => {
    let rythme: ReturnType<typeof setInterval> | undefined;
    let attente: ReturnType<typeof setTimeout> | undefined;
    /** Un changement appris juste quand la page se cachait : on le lit à son retour. */
    let aLire = false;
    const lireLaSuite = () => {
      aLire = document.hidden;
      if (!aLire) void relire(cache);
    };
    demander.current = () => {
      if (document.hidden) return;
      boutique.version().then(() => cache.refetchQueries({ queryKey: BOUTIQUE, type: 'active', predicate: aReprendre }, { cancelRefetch: false }), () => undefined);
    };
    const regler = () => {
      clearInterval(rythme);
      if (document.hidden) return;
      if (aLire) lireLaSuite();
      demander.current();
      rythme = setInterval(() => demander.current(), RYTHME);
    };
    const revenue = (e: PageTransitionEvent) => { if (e.persisted) regler(); };
    const arreter = surChangement(() => {
      clearTimeout(attente);
      attente = setTimeout(lireLaSuite, REGROUPE);
    });
    rythme = setInterval(() => demander.current(), RYTHME);
    document.addEventListener('visibilitychange', regler);
    addEventListener('pageshow', revenue);
    addEventListener('online', regler);
    return () => {
      arreter();
      clearInterval(rythme);
      clearTimeout(attente);
      document.removeEventListener('visibilitychange', regler);
      removeEventListener('pageshow', revenue);
      removeEventListener('online', regler);
    };
  }, [cache]);

  // À l'arrivée, les données viennent d'être lues. Ensuite, chaque changement de page demande tout de suite.
  const vue = useRef(page);
  useEffect(() => {
    if (vue.current === page) return;
    vue.current = page;
    demander.current();
  }, [page]);
}
