import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { requetes } from '../../donnees/requetes';
import { memoire } from '../outils';
import { useRideau } from './etatRideau';

declare global {
  interface Window { rideauPret?: Promise<'fini' | 'touche'> }
}

/** Connexion lente : le rideau attend les textes et les affiches de l'accueil, jamais longtemps. */
const PATIENCE = 1200;

function lever(): void {
  if (useRideau.getState().etat !== 'baisse') return;
  useRideau.setState({ etat: 'monte' });
  memoire.ecrire('gc-rideau', '1', 'session');
  document.body.style.overflow = '';
  const rideau = document.getElementById('rideau')!;
  rideau.animate(
    [
      { transform: 'none', borderRadius: '0 0 0 0/0 0 0 0' },
      { borderRadius: '0 0 50% 50%/0 0 18% 18%', offset: 0.45 },
      { transform: 'translateY(-112%)', borderRadius: '0 0 50% 50%/0 0 8% 8%' },
    ],
    { duration: 900, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' },
  ).onfinish = () => { rideau.remove(); useRideau.setState({ etat: 'fini' }); };
}

/** Le rideau est posé par public/rideau.js, avant le chargement du site. La boutique le lève quand elle est là. */
export function useLeverRideau(): void {
  const cache = useQueryClient();
  useEffect(() => {
    let present = true;
    void window.rideauPret?.then(async (raison) => {
      if (raison === 'fini') await Promise.race([cache.prefetchQuery(requetes.reglages()), new Promise((suite) => { setTimeout(suite, PATIENCE); })]);
      if (present) lever();
    });
    return () => { present = false; };
  }, [cache]);
}

/** Une panne : plus rien à dévoiler, l'explication doit se voir. */
export function retirerRideau(): void {
  document.getElementById('rideau')?.remove();
  document.body.style.overflow = '';
  useRideau.setState({ etat: 'fini' });
}
