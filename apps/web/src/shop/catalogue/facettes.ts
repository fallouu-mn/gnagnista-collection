import { type QueryClient, queryOptions } from '@tanstack/react-query';
import { boutique } from '../../donnees/boutique';
import { requetes } from '../../donnees/requetes';
import { trierTailles } from './filtres';

export interface Facettes { tailles: string[]; couleurs: { nom: string; code: string | null }[] }

const EN_MEME_TEMPS = 4;

/**
 * Tailles et couleurs des articles en ligne. Le contrat ne les donne pas avec la liste : on lit les fiches,
 * à l'ouverture du panneau seulement. Elles restent en cache pour les pages produit.
 */
export const requeteFacettes = (cache: QueryClient) => queryOptions({
  queryKey: ['boutique', 'facettes'],
  staleTime: 5 * 60_000,
  queryFn: async ({ signal }): Promise<Facettes> => {
    const premiere = await boutique.produits({}, signal);
    const autres = await Promise.all(Array.from({ length: premiere.pages - 1 }, (_, i) => boutique.produits({ page: i + 2 }, signal)));
    const slugs = [premiere, ...autres].flatMap((p) => p.produits.map((x) => x.slug));
    const variantes: { taille: string; couleur: string; codeCouleur: string | null; stock: number }[] = [];
    const lire = async () => {
      for (let slug = slugs.shift(); slug; slug = slugs.shift()) {
        // Un article retiré entre-temps ne doit pas vider tout le panneau.
        variantes.push(...await cache.fetchQuery(requetes.produit(slug)).then((p) => p.variantes, () => []));
      }
    };
    await Promise.all(Array.from({ length: EN_MEME_TEMPS }, lire));
    const couleurs = new Map(variantes.filter((v) => v.couleur).map((v) => [v.couleur, v.codeCouleur]));
    return {
      tailles: trierTailles(variantes.filter((v) => v.stock > 0).map((v) => v.taille)),
      couleurs: [...couleurs].map(([nom, code]) => ({ nom, code })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    };
  },
});
