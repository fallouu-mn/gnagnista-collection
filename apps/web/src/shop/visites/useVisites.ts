import { useEffect } from 'react';
import { useCommande } from '../commande/store';
import { envoyer, noter } from './visites';

/** Note les pages et les liens WhatsApp, et envoie le tout quand la page passe à l'arrière-plan. */
export function useVisites(page: string): void {
  // Une fiche se note elle-même, avec son article.
  useEffect(() => { if (!page.startsWith('/produit/')) noter('PAGE', { detail: page }); }, [page]);
  useEffect(() => {
    const cachee = () => { if (document.hidden) envoyer(); };
    const clic = (e: MouseEvent) => {
      const lien = e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a[href^="https://wa.me/"]');
      // « Me prévenir » se note sur la fiche.
      if (lien && !lien.hasAttribute('data-prevenir')) noter('WHATSAPP_OUVERT', { detail: lien.closest('[role=dialog]:not([data-lecteur])') ? useCommande.getState().commande?.reference : undefined });
    };
    document.addEventListener('visibilitychange', cachee);
    addEventListener('pagehide', envoyer);
    document.addEventListener('click', clic, true);
    return () => {
      document.removeEventListener('visibilitychange', cachee);
      removeEventListener('pagehide', envoyer);
      document.removeEventListener('click', clic, true);
      envoyer();
    };
  }, []);
}
